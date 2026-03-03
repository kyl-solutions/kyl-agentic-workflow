import { Router } from 'express';
import { routeChat, resolveModelForMachine } from '../engine/wire-router';
import { resolveChain, composePayload } from '../engine/chain-resolver';
import type { WireDef } from '../engine/chain-resolver';
import { registry } from '../providers/registry';
import { AnthropicProvider } from '../providers/anthropic';
import { getAllToolDefinitions } from '../engine/tool-definitions';
import { getSystemPrompt } from '../engine/system-prompt';
import type { ChatMessage } from '../providers/types';

export const chatRouter = Router();

// POST /api/chat — SSE streaming chat routed through wires (tool-aware)
chatRouter.post('/chat', async (req, res) => {
  const { machineId, messages, wires, processorIds, modelIds, options } = req.body as {
    machineId: string;
    messages: ChatMessage[];
    wires: Array<{ id: string; fromPortId: string; toPortId: string; signalType: string }>;
    processorIds?: string[];
    modelIds?: string[];
    options?: { maxTokens?: number; temperature?: number; systemPrompt?: string };
  };

  if (!machineId || !messages?.length || !wires) {
    res.status(400).json({ error: 'machineId, messages, and wires are required' });
    return;
  }

  // SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  try {
    // ── Chain resolution ──────────────────────────────────────────────
    // If the client sends processorIds + modelIds, resolve the full chain.
    // Otherwise fall back to legacy direct machine → model resolution.
    const chain = (processorIds && modelIds)
      ? resolveChain(machineId, wires as WireDef[], processorIds, modelIds)
      : null;

    const modelId = chain?.modelId || resolveModelForMachine(machineId, wires);
    if (!modelId) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: `No model wired to machine "${machineId}"` })}\n\n`);
      res.end();
      return;
    }

    const mapping = registry.getMapping(modelId);
    if (!mapping) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: `No provider for model "${modelId}"` })}\n\n`);
      res.end();
      return;
    }

    // ── Compose payload from chain or fall back to monolithic prompt ──
    let systemPrompt: string;
    let tools: ReturnType<typeof getAllToolDefinitions>;
    let needsAgenticLoop: boolean;

    if (chain && chain.processors.length > 0) {
      const payload = composePayload(chain);
      systemPrompt = options?.systemPrompt || payload.systemPrompt;
      tools = payload.tools;
      needsAgenticLoop = payload.requiresAgenticLoop;
    } else {
      // Legacy: monolithic system prompt + all tools
      systemPrompt = options?.systemPrompt || getSystemPrompt(machineId, mapping.modelId);
      tools = getAllToolDefinitions();
      needsAgenticLoop = true;
    }

    // Tool-aware path for Anthropic models
    if (mapping.provider.providerType === 'anthropic' && needsAgenticLoop && tools.length > 0) {
      const provider = mapping.provider as AnthropicProvider;

      const stream = provider.chatWithTools(messages, {
        model: mapping.modelId,
        maxTokens: options?.maxTokens || 4096,
        temperature: options?.temperature,
        systemPrompt,
        tools,
        reflectRefine: true,
      });

      for await (const event of stream) {
        res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      }
    } else if (mapping.provider.providerType === 'anthropic') {
      // Anthropic but no tools (e.g. Chat Mode processor) — use plain streaming
      const provider = mapping.provider as AnthropicProvider;

      const stream = provider.chatWithTools(messages, {
        model: mapping.modelId,
        maxTokens: options?.maxTokens || 4096,
        temperature: options?.temperature,
        systemPrompt,
        tools: [],
        reflectRefine: false,
      });

      for await (const event of stream) {
        res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      }
    } else {
      // Plain text streaming for non-Anthropic models
      res.write(`event: thinking\ndata: ${JSON.stringify({ type: 'thinking', activity: 'Thinking...' })}\n\n`);

      const stream = routeChat(machineId, wires, messages, options);
      for await (const token of stream) {
        res.write(`event: chunk\ndata: ${JSON.stringify({ type: 'chunk', text: token })}\n\n`);
      }

      res.write(`event: done\ndata: ${JSON.stringify({ type: 'done' })}\n\n`);
    }

    res.end();
  } catch (e) {
    let errorMsg = e instanceof Error ? e.message : String(e);
    if (e && typeof e === 'object') {
      // HTTP-level errors (status is a number)
      if ('status' in e && typeof (e as { status: unknown }).status === 'number') {
        const status = (e as { status: number }).status;
        if (status === 529) errorMsg = 'Anthropic API is overloaded. Try again in a few seconds.';
        else if (status === 429) errorMsg = 'Rate limited. Slow down and try again.';
        else if (status === 401) errorMsg = 'Invalid API key. Check Settings.';
      }
      // SSE-level errors (status is undefined, error body has type)
      if ('error' in e) {
        const body = (e as { error: Record<string, unknown> }).error;
        const errType = body?.type || (body?.error as Record<string, unknown> | undefined)?.type;
        if (errType === 'overloaded_error') errorMsg = 'Anthropic API is overloaded. Try again in a few seconds.';
        else if (errType === 'rate_limit_error') errorMsg = 'Rate limited. Slow down and try again.';
        else if (errType === 'authentication_error') errorMsg = 'Invalid API key. Check Settings.';
      }
    }
    if (errorMsg.length > 150) errorMsg = errorMsg.slice(0, 150) + '...';
    res.write(`event: error\ndata: ${JSON.stringify({ type: 'error', error: errorMsg })}\n\n`);
    res.end();
  }
});
