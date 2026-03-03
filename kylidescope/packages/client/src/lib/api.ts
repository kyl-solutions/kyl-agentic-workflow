import type { InferResult } from '@/types/pipeline';
import type { AgentMessageResponse, AgentAnalysis } from '@/types/agent';

// In Tauri production builds, connect directly to the sidecar server.
// In dev (Vite), the proxy handles /api → localhost:3001.
const isTauri = '__TAURI__' in window;
const BASE = isTauri ? 'http://127.0.0.1:3001/api' : '/api';
export const WS_BASE = isTauri ? 'ws://127.0.0.1:3001' : `ws://${window.location.host}`;

// ─── Original pipeline inference ─────────────────────────────────────────────

export async function runInference(
  input: unknown,
  pipeline: unknown[],
  entry?: string
): Promise<InferResult> {
  const res = await fetch(`${BASE}/infer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, pipeline, entry }),
  });
  if (!res.ok) throw new Error(`Inference failed: ${res.statusText}`);
  return res.json();
}

// ─── Agent endpoints ─────────────────────────────────────────────────────────

export async function sendAgentLog(
  pipeline: unknown[],
  input?: unknown,
  entry?: string,
  action: string = 'edit'
): Promise<{ ok: boolean; analysis: AgentAnalysis }> {
  const res = await fetch(`${BASE}/agent/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pipeline, input, entry, action }),
  });
  if (!res.ok) throw new Error(`Agent log failed: ${res.statusText}`);
  return res.json();
}

export async function sendAgentMessage(
  text: string,
  pipeline: unknown[]
): Promise<AgentMessageResponse> {
  const res = await fetch(`${BASE}/agent/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, pipeline }),
  });
  if (!res.ok) throw new Error(`Agent message failed: ${res.statusText}`);
  return res.json();
}

export async function getAgentStatus(): Promise<{ latest: AgentAnalysis | null; history: unknown[] }> {
  const res = await fetch(`${BASE}/agent/status`);
  if (!res.ok) throw new Error(`Agent status failed: ${res.statusText}`);
  return res.json();
}

// ─── Wire-routed chat (SSE streaming) ────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface WireConfig {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: string;
}

// ─── SSE Event types from the server ────────────────────────────────────────

export interface ToolUseEvent {
  type: 'tool_use';
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultEvent {
  type: 'tool_result';
  name: string;
  content: string;
  is_error: boolean;
}

export interface ThinkingEvent {
  type: 'thinking';
  activity: string;
}

export type ChatSSEEvent =
  | ThinkingEvent
  | ToolUseEvent
  | ToolResultEvent
  | { type: 'chunk'; text: string }
  | { type: 'done' }
  | { type: 'error'; error: string };

export interface StreamChatCallbacks {
  onChunk: (text: string) => void;
  onToolUse?: (event: ToolUseEvent) => void;
  onToolResult?: (event: ToolResultEvent) => void;
  onThinking?: (event: ThinkingEvent) => void;
  onDone: () => void;
  onError: (error: string) => void;
}

export async function streamChat(
  machineId: string,
  messages: ChatMessage[],
  wires: WireConfig[],
  onTokenOrCallbacks: ((token: string) => void) | StreamChatCallbacks,
  onDone?: () => void,
  onError?: (error: string) => void,
  /** Processing module IDs to include in chain resolution */
  processorIds?: string[],
  /** Model IDs the client knows about for chain resolution */
  modelIds?: string[],
): Promise<void> {
  // Support both legacy (positional) and new (object) signatures
  const cb: StreamChatCallbacks = typeof onTokenOrCallbacks === 'function'
    ? { onChunk: onTokenOrCallbacks, onDone: onDone!, onError: onError! }
    : onTokenOrCallbacks;

  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ machineId, messages, wires, processorIds, modelIds }),
  });

  if (!res.ok) {
    const text = await res.text();
    cb.onError(`Chat failed (${res.status}): ${text}`);
    return;
  }

  if (!res.body) {
    cb.onError('No response body');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    let currentEventType = '';
    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.startsWith('event: ')) {
        currentEventType = trimmed.slice(7);
        continue;
      }

      if (!trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);

      try {
        const json = JSON.parse(data);
        const eventType = currentEventType || json.type;
        currentEventType = '';

        switch (eventType) {
          case 'chunk':
            cb.onChunk(json.text || json.token || '');
            break;
          case 'tool_use':
            cb.onToolUse?.(json as ToolUseEvent);
            break;
          case 'tool_result':
            cb.onToolResult?.(json as ToolResultEvent);
            break;
          case 'thinking':
            cb.onThinking?.(json as ThinkingEvent);
            break;
          case 'done':
            cb.onDone();
            return;
          case 'error':
            cb.onError(json.error || json.message || 'Unknown error');
            return;
          default:
            // Legacy fallback
            if (json.error) { cb.onError(json.error); return; }
            if (json.done) { cb.onDone(); return; }
            if (json.token) { cb.onChunk(json.token); }
            break;
        }
      } catch {
        // Skip malformed SSE
      }
    }
  }

  cb.onDone();
}

// ─── Config endpoints ────────────────────────────────────────────────────────

export async function getConfig(): Promise<{
  wires: WireConfig[];
  customMachines: unknown[];
  customModels: unknown[];
  hasAnthropicKey: boolean;
  hasOpenAIKey: boolean;
  lmStudioUrl: string;
  creativeNodeUrl: string;
}> {
  const res = await fetch(`${BASE}/config`);
  if (!res.ok) throw new Error(`Config fetch failed: ${res.statusText}`);
  return res.json();
}

export async function saveWires(wires: WireConfig[]): Promise<void> {
  await fetch(`${BASE}/config/wires`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wires }),
  });
}

export async function saveApiKey(key: string, value: string): Promise<void> {
  await fetch(`${BASE}/config/keys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  });
}

export async function addCustomModel(model: unknown): Promise<void> {
  await fetch(`${BASE}/config/models`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(model),
  });
}

export async function addCustomMachine(machine: unknown): Promise<void> {
  await fetch(`${BASE}/config/machines`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(machine),
  });
}

// ─── File system endpoints ───────────────────────────────────────────────────

export interface TreeEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TreeEntry[];
}

export async function getFileTree(root?: string, depth: number = 4): Promise<{ root: string; tree: TreeEntry[] }> {
  const params = new URLSearchParams({ depth: String(depth) });
  if (root) params.set('root', root);
  const res = await fetch(`${BASE}/fs/tree?${params}`);
  if (!res.ok) throw new Error(`File tree failed: ${res.statusText}`);
  return res.json();
}

export async function readFile(filePath: string): Promise<{
  path: string;
  name: string;
  ext: string;
  content: string;
  size: number;
}> {
  const res = await fetch(`${BASE}/fs/read?path=${encodeURIComponent(filePath)}`);
  if (!res.ok) throw new Error(`File read failed: ${res.statusText}`);
  return res.json();
}

// ─── Wire preset endpoints ──────────────────────────────────────────────────

export interface WirePresetData {
  id: string;
  name: string;
  description: string;
  wires: WireConfig[];
  createdAt: string;
}

export async function getPresets(): Promise<{ presets: WirePresetData[]; activePresetId: string | null }> {
  const res = await fetch(`${BASE}/config/presets`);
  if (!res.ok) throw new Error(`Presets fetch failed: ${res.statusText}`);
  return res.json();
}

export async function savePreset(name: string, description: string): Promise<WirePresetData> {
  const res = await fetch(`${BASE}/config/presets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) throw new Error(`Preset save failed: ${res.statusText}`);
  const data = await res.json();
  return data.preset;
}

export async function loadPresetById(id: string): Promise<{ wires: WireConfig[]; activePresetId: string }> {
  const res = await fetch(`${BASE}/config/presets/${id}/load`, { method: 'POST' });
  if (!res.ok) throw new Error(`Preset load failed: ${res.statusText}`);
  return res.json();
}

export async function deletePreset(id: string): Promise<void> {
  await fetch(`${BASE}/config/presets/${id}`, { method: 'DELETE' });
}

// ─── Health endpoints ────────────────────────────────────────────────────────

export async function getModelHealth(): Promise<Record<string, boolean>> {
  try {
    const res = await fetch(`${BASE}/health/models`);
    if (!res.ok) return {};
    const data = await res.json();
    return data.models || {};
  } catch {
    return {};
  }
}

export async function getMachineHealth(): Promise<Record<string, boolean>> {
  try {
    const res = await fetch(`${BASE}/health/machines`);
    if (!res.ok) return {};
    const data = await res.json();
    return data.machines || {};
  } catch {
    return {};
  }
}
