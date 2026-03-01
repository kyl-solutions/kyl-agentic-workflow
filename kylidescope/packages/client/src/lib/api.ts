import type { InferResult } from '@/types/pipeline';
import type { AgentMessageResponse, AgentAnalysis } from '@/types/agent';

const BASE = '/api';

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

export async function streamChat(
  machineId: string,
  messages: ChatMessage[],
  wires: WireConfig[],
  onToken: (token: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
): Promise<void> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ machineId, messages, wires }),
  });

  if (!res.ok) {
    const text = await res.text();
    onError(`Chat failed (${res.status}): ${text}`);
    return;
  }

  if (!res.body) {
    onError('No response body');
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

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);

      try {
        const json = JSON.parse(data);
        if (json.error) {
          onError(json.error);
          return;
        }
        if (json.done) {
          onDone();
          return;
        }
        if (json.token) {
          onToken(json.token);
        }
      } catch {
        // Skip malformed SSE
      }
    }
  }

  onDone();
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
