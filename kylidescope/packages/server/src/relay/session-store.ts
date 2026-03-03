import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { ChatMessage, ContentBlock } from '../providers/types';
import { loadConfig } from '../config';
import { resolveModelForMachine } from '../engine/wire-router';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface RelaySession {
  id: string;
  machineId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  title: string;
  model?: string;
  summary?: string;
  summaryMessageCount?: number;
}

// ─── Storage ────────────────────────────────────────────────────────────────

const SESSIONS_PATH = path.resolve(__dirname, '../../relay-sessions.json');
const MAX_SESSIONS = 20;
const sessions = new Map<string, RelaySession>();

export function loadSessions(): void {
  try {
    if (fs.existsSync(SESSIONS_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SESSIONS_PATH, 'utf-8'));
      if (Array.isArray(raw)) {
        for (const s of raw) sessions.set(s.id, s);
      }
    }
    console.log(`Relay sessions loaded: ${sessions.size}`);
  } catch {
    console.warn('Failed to load relay-sessions.json, starting fresh');
  }
}

export function flushSessions(): void {
  const arr = Array.from(sessions.values()).map(s => ({
    ...s,
    // Strip base64 image data from persisted messages to keep file small
    messages: s.messages.map(stripImageData),
  }));
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify(arr, null, 2), 'utf-8');
}

function stripImageData(msg: ChatMessage): ChatMessage {
  if (typeof msg.content === 'string') return msg;
  return {
    ...msg,
    content: msg.content.map((block): ContentBlock => {
      if (block.type === 'image') {
        const sizeKB = Math.round(block.source.data.length * 0.75 / 1024);
        return { type: 'text', text: `[Image: ${block.source.media_type}, ${sizeKB}KB]` };
      }
      return block;
    }),
  };
}

// ─── CRUD ───────────────────────────────────────────────────────────────────

export function createSession(machineId?: string): RelaySession {
  const config = loadConfig();
  const wires = config.wires;

  // Pick default machine: first machine with a PROMPT data wire, or 'my-mac'
  let resolvedMachine = machineId || 'my-mac';
  if (!machineId && wires.length > 0) {
    const promptWire = wires.find(
      w => w.signalType === 'data' && w.fromPortId.includes(':PROMPT')
    );
    if (promptWire) {
      resolvedMachine = promptWire.fromPortId.split(':')[0];
    }
  }

  const modelId = resolveModelForMachine(resolvedMachine, wires) || undefined;

  const session: RelaySession = {
    id: crypto.randomUUID(),
    machineId: resolvedMachine,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    title: 'New Conversation',
    model: modelId,
  };

  sessions.set(session.id, session);

  // Prune oldest if over limit
  if (sessions.size > MAX_SESSIONS) {
    const sorted = Array.from(sessions.values()).sort(
      (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
    );
    sessions.delete(sorted[0].id);
  }

  flushSessions();
  return session;
}

export function getSession(id: string): RelaySession | undefined {
  return sessions.get(id);
}

export function appendMessage(sessionId: string, msg: ChatMessage): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.messages.push(msg);
  session.updatedAt = new Date().toISOString();

  // Auto-title from first user message
  if (session.title === 'New Conversation' && msg.role === 'user') {
    const text = typeof msg.content === 'string'
      ? msg.content
      : (msg.content.find(b => b.type === 'text') as { text: string } | undefined)?.text || '';
    session.title = text.slice(0, 60) + (text.length > 60 ? '...' : '');
  }
}

export function clearAllSessions(): void {
  sessions.clear();
  flushSessions();
}

export function getAllSessions(): RelaySession[] {
  return Array.from(sessions.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function updateSessionSummary(id: string, summary: string): void {
  const session = sessions.get(id);
  if (!session) return;
  session.summary = summary;
  session.summaryMessageCount = session.messages.length;
  flushSessions();
}

export function getRecentSummaries(excludeId?: string, limit = 3): Array<{ title: string; summary: string; updatedAt: string }> {
  return Array.from(sessions.values())
    .filter(s => s.id !== excludeId && s.summary)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, limit)
    .map(s => ({ title: s.title, summary: s.summary!, updatedAt: s.updatedAt }));
}

export function deleteSession(id: string): boolean {
  const deleted = sessions.delete(id);
  if (deleted) flushSessions();
  return deleted;
}
