import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { relayAuth } from '../relay/auth';
import { buildTree, IGNORED } from '../utils/fs-helpers';
import {
  createSession,
  getSession,
  appendMessage,
  clearAllSessions,
  getAllSessions,
  deleteSession,
  flushSessions,
  updateSessionSummary,
} from '../relay/session-store';
import { routeChat, resolveModelForMachine } from '../engine/wire-router';
import { loadConfig } from '../config';
import { registry } from '../providers/registry';
import type { ChatMessage, ContentBlock, RelaySSEEvent } from '../providers/types';
import { AnthropicProvider } from '../providers/anthropic';
import { getAllToolDefinitions } from '../engine/tool-definitions';
import { getSystemPrompt } from '../engine/system-prompt';
import { needsSummary, generateSummary } from '../engine/session-summary';

export const relayRouter = Router();

// Apply auth to all relay routes
relayRouter.use('/relay', relayAuth);

// Track active streams for abort support
const activeStreams = new Map<string, AbortController>();

// Max messages to send to model (prevent context overflow)
const MAX_HISTORY_MESSAGES = 50;

// ─── POST /relay/sessions — Create a new relay session ──────────────────────

relayRouter.post('/relay/sessions', (req, res) => {
  const { machineId } = req.body || {};
  const session = createSession(machineId);
  res.json({
    sessionId: session.id,
    machineId: session.machineId,
    model: session.model,
    createdAt: session.createdAt,
  });
});

// ─── GET /relay/sessions — List all sessions ────────────────────────────────

relayRouter.get('/relay/sessions', (_req, res) => {
  const sessions = getAllSessions();
  res.json({
    sessions: sessions.map(s => ({
      id: s.id,
      title: s.title,
      machineId: s.machineId,
      model: s.model,
      messageCount: s.messages.length,
      summary: s.summary || null,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    })),
  });
});

// ─── GET /relay/sessions/:id — Get single session with messages ─────────────

relayRouter.get('/relay/sessions/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  // Return session with messages, stripping tool_use/tool_result blocks for mobile display
  const displayMessages = session.messages
    .filter(m => typeof m.content === 'string' || (Array.isArray(m.content) && m.content.some(b => b.type === 'text')))
    .map(m => ({
      role: m.role,
      text: typeof m.content === 'string'
        ? m.content
        : (m.content.filter(b => b.type === 'text') as Array<{ type: 'text'; text: string }>).map(b => b.text).join(''),
      timestamp: session.updatedAt,
    }));

  res.json({
    id: session.id,
    title: session.title,
    machineId: session.machineId,
    model: session.model,
    messageCount: session.messages.length,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    messages: displayMessages,
  });
});

// ─── DELETE /relay/sessions/:id — Delete individual session ─────────────────

relayRouter.delete('/relay/sessions/:id', (req, res) => {
  const deleted = deleteSession(req.params.id);
  if (deleted) {
    res.json({ ok: true });
  } else {
    res.status(404).json({ error: 'Session not found' });
  }
});

// ─── DELETE /relay/sessions — Clear all relay sessions ──────────────────────

relayRouter.delete('/relay/sessions', (_req, res) => {
  clearAllSessions();
  res.json({ ok: true });
});

// ─── POST /relay/chat — Main chat endpoint (SSE streaming) ─────────────────

relayRouter.post('/relay/chat', async (req, res) => {
  const { sessionId, message, image, images } = req.body as {
    sessionId?: string;
    message: string;
    image?: string;       // legacy single base64 image
    mediaType?: string;   // legacy single mediaType
    images?: Array<{ data: string; mediaType: string }>;  // multi-image support
  };

  if (!message && !image && (!images || images.length === 0)) {
    res.status(400).json({ error: 'message or image is required' });
    return;
  }

  let session = sessionId ? getSession(sessionId) : undefined;
  let isNew = false;

  // Auto-create session if not found
  if (!session) {
    session = createSession();
    isNew = true;
  }

  // Build user message
  let userMsg: ChatMessage;
  const hasImages = (images && images.length > 0) || image;
  if (hasImages) {
    const contentBlocks: ContentBlock[] = [];
    if (message) {
      contentBlocks.push({ type: 'text', text: message });
    }
    // Multi-image array (preferred)
    if (images && images.length > 0) {
      for (const img of images) {
        contentBlocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mediaType || 'image/jpeg',
            data: img.data,
          },
        });
      }
    } else if (image) {
      // Legacy single image fallback
      contentBlocks.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: req.body.mediaType || 'image/jpeg',
          data: image,
        },
      });
    }
    userMsg = { role: 'user', content: contentBlocks };
  } else {
    userMsg = { role: 'user', content: message };
  }

  appendMessage(session.id, userMsg);

  // Load current wires from config
  const config = loadConfig();
  const wires = config.wires;

  // SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Send session event first
  res.write(`event: session\ndata: ${JSON.stringify({
    sessionId: session.id,
    isNew,
  })}\n\n`);

  // Track active stream for abort support
  const abortController = new AbortController();
  activeStreams.set(session.id, abortController);

  // Abort on client disconnect (use 'close' on res, not req)
  res.on('close', () => {
    if (!abortController.signal.aborted) {
      abortController.abort();
    }
    activeStreams.delete(session!.id);
  });

  try {
    // Only send the last N messages to the model
    const historySlice = session.messages.length > MAX_HISTORY_MESSAGES
      ? session.messages.slice(-MAX_HISTORY_MESSAGES)
      : session.messages;

    // Resolve which model this machine is wired to
    const modelId = resolveModelForMachine(session.machineId, wires);
    if (!modelId) {
      res.write(`event: error\ndata: ${JSON.stringify({
        message: `No model wired to machine "${session.machineId}". Connect a wire on the desktop first.`,
      })}\n\n`);
      res.end();
      return;
    }

    const mapping = registry.getMapping(modelId);
    if (!mapping) {
      res.write(`event: error\ndata: ${JSON.stringify({
        message: `Model "${modelId}" has no inference provider configured.`,
      })}\n\n`);
      res.end();
      return;
    }

    let fullResponse = '';

    // Tool-aware path for Anthropic models
    if (mapping.provider.providerType === 'anthropic') {
      const provider = mapping.provider as AnthropicProvider;
      const tools = getAllToolDefinitions();
      const systemPrompt = getSystemPrompt(session.machineId, mapping.modelId);

      const stream = provider.chatWithTools(historySlice, {
        model: mapping.modelId,
        maxTokens: 4096,
        systemPrompt,
        tools,
        reflectRefine: true,
      });

      for await (const event of stream) {
        if (abortController.signal.aborted) break;

        // Write structured SSE events
        res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);

        // Accumulate text for session history
        if (event.type === 'chunk') {
          fullResponse += event.text;
        }
      }
    } else {
      // Plain text streaming for non-Anthropic models (no tools)
      res.write(`event: thinking\ndata: ${JSON.stringify({ activity: 'Thinking...' })}\n\n`);

      const stream = routeChat(session.machineId, wires, historySlice);
      for await (const token of stream) {
        if (abortController.signal.aborted) break;
        fullResponse += token;
        res.write(`event: chunk\ndata: ${JSON.stringify({ type: 'chunk', text: token })}\n\n`);
      }

      res.write(`event: done\ndata: ${JSON.stringify({ type: 'done' })}\n\n`);
    }

    // Append assistant response to session history
    if (fullResponse) {
      appendMessage(session.id, { role: 'assistant', content: fullResponse });
      flushSessions();

      // Fire-and-forget summary generation
      const currentSession = getSession(session.id);
      if (currentSession && needsSummary(currentSession)) {
        generateSummary(currentSession).then(summary => {
          if (summary) {
            updateSessionSummary(currentSession.id, summary);
            console.log(`[relay] Summary generated for session ${currentSession.id.slice(0, 8)}...`);
          }
        }).catch(() => { /* non-critical */ });
      }
    }
  } catch (e) {
    console.error('[relay] error:', e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200));
    let errorMsg = e instanceof Error ? e.message : String(e);
    if (e && typeof e === 'object') {
      if ('status' in e && typeof (e as { status: unknown }).status === 'number') {
        const status = (e as { status: number }).status;
        if (status === 529) errorMsg = 'Anthropic API is overloaded. Try again in a few seconds.';
        else if (status === 429) errorMsg = 'Rate limited. Slow down and try again.';
        else if (status === 401) errorMsg = 'Invalid API key. Check Settings.';
      }
      if ('error' in e) {
        const body = (e as { error: Record<string, unknown> }).error;
        const errType = body?.type || (body?.error as Record<string, unknown> | undefined)?.type;
        if (errType === 'overloaded_error') errorMsg = 'Anthropic API is overloaded. Try again in a few seconds.';
        else if (errType === 'rate_limit_error') errorMsg = 'Rate limited. Slow down and try again.';
        else if (errType === 'authentication_error') errorMsg = 'Invalid API key. Check Settings.';
      }
    }
    if (errorMsg.length > 150) errorMsg = errorMsg.slice(0, 150) + '...';
    res.write(`event: error\ndata: ${JSON.stringify({ message: errorMsg })}\n\n`);
  } finally {
    activeStreams.delete(session.id);
    res.end();
  }
});

// ─── POST /relay/chat/abort — Abort an active stream ────────────────────────

relayRouter.post('/relay/chat/abort', (req, res) => {
  const { sessionId } = req.body;
  const controller = activeStreams.get(sessionId);
  if (controller) {
    controller.abort();
    activeStreams.delete(sessionId);
    res.json({ ok: true, aborted: true });
  } else {
    res.json({ ok: true, aborted: false });
  }
});

// ─── GET /relay/health — Combined health for mobile display ─────────────────

relayRouter.get('/relay/health', async (_req, res) => {
  try {
    const modelHealth = await registry.healthCheckAll();
    const config = loadConfig();
    res.json({
      status: 'ok',
      service: 'kylidescope-relay',
      uptime: process.uptime(),
      models: modelHealth,
      wires: config.wires.length,
      sessions: getAllSessions().length,
    });
  } catch (e) {
    res.status(500).json({ status: 'error', error: String(e) });
  }
});

// ─── GET /relay/projects — List known project directories ───────────────────

relayRouter.get('/relay/projects', (_req, res) => {
  const devDir = path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');
  const projects: Array<{
    name: string;
    path: string;
    type: string;
    lastCommit?: { timestamp: number; message: string } | null;
  }> = [];

  try {
    if (fs.existsSync(devDir)) {
      const entries = fs.readdirSync(devDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const projectPath = path.join(devDir, entry.name);
        const isGit = fs.existsSync(path.join(projectPath, '.git'));
        projects.push({
          name: entry.name,
          path: projectPath,
          type: isGit ? 'git' : 'directory',
          lastCommit: null,
        });
      }
    }
  } catch {
    // Fall through with empty list
  }

  // Always include the KYLIDESCOPE workspace
  const cwd = process.cwd();
  if (!projects.some(p => p.path === cwd)) {
    projects.unshift({
      name: 'KYLIDESCOPE',
      path: cwd,
      type: 'git',
      lastCommit: null,
    });
  }

  res.json({ projects });
});

// ─── GET /relay/projects/:name/context — Read project context file ──────────

relayRouter.get('/relay/projects/:name/context', (req, res) => {
  const projectName = req.params.name;
  const devDir = path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');
  const projectDir = path.join(devDir, projectName);

  if (!fs.existsSync(projectDir)) {
    res.json({ found: false, name: projectName });
    return;
  }

  // Look for context files in priority order
  const contextFiles = [
    '.claude/commands',
    'CLAUDE.md',
    'README.md',
  ];

  for (const file of contextFiles) {
    const filePath = path.join(projectDir, file);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        res.json({
          found: true,
          command: file === 'CLAUDE.md' ? 'claude-context' : path.basename(file, '.md'),
          content,
          path: filePath,
        });
        return;
      } catch {
        // Try next file
      }
    }
  }

  res.json({ found: false, name: projectName });
});

// ─── GET /relay/fs/tree — Authenticated file tree ───────────────────────────

relayRouter.get('/relay/fs/tree', (req, res) => {
  const root = (req.query.root as string) || path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');
  const depth = parseInt(req.query.depth as string) || 3;

  if (!fs.existsSync(root)) {
    res.status(404).json({ error: 'Path not found' });
    return;
  }

  const tree = buildTree(root, 0, depth);
  res.json({ root, tree });
});

// ─── GET /relay/fs/list — Authenticated flat directory listing ──────────────

relayRouter.get('/relay/fs/list', (req, res) => {
  const dirPath = (req.query.path as string) || path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');

  if (!fs.existsSync(dirPath)) {
    res.status(404).json({ error: 'Path not found' });
    return;
  }

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(e => !IGNORED.has(e.name))
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      })
      .map(e => ({
        name: e.name,
        path: path.join(dirPath, e.name),
        type: e.isDirectory() ? 'directory' : 'file',
      }));

    res.json({ path: dirPath, entries });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// ─── GET /relay/fs/read — Authenticated file read ───────────────────────────

relayRouter.get('/relay/fs/read', (req, res) => {
  const filePath = req.query.path as string;
  if (!filePath) {
    res.status(400).json({ error: 'path query param required' });
    return;
  }

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  const stat = fs.statSync(filePath);
  if (stat.isDirectory()) {
    res.status(400).json({ error: 'Path is a directory' });
    return;
  }

  if (stat.size > 1024 * 1024) {
    res.status(413).json({ error: 'File too large (>1MB)' });
    return;
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const ext = path.extname(filePath).slice(1);

  res.json({
    path: filePath,
    name: path.basename(filePath),
    ext,
    content,
    size: stat.size,
  });
});
