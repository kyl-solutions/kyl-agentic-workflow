import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

// ─── Environment (secrets) ───────────────────────────────────────────────────

export const env = {
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  LM_STUDIO_URL: process.env.LM_STUDIO_URL || 'http://localhost:1234/v1',
  CREATIVE_NODE_URL: process.env.CREATIVE_NODE_URL || 'http://localhost:8000',
  PORT: parseInt(process.env.PORT || '3001', 10),
  RELAY_AUTH_TOKEN: process.env.RELAY_AUTH_TOKEN || '',
};

// ─── Persisted config (config.json) ──────────────────────────────────────────

const CONFIG_PATH = path.resolve(__dirname, '../config.json');

export interface WireConfig {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: string;
  label?: string;
}

export interface CustomMachine {
  id: string;
  name: string;
  role: string;
  description: string;
  hardware: string;
  ram: string;
  status: string;
  resources: Array<{ label: string; path: string; type: string }>;
  outputs: Array<{ label: string; direction: string; signalType: string; position: { row: number; col: number } }>;
}

export interface CustomModel {
  id: string;
  name: string;
  provider: string;
  category: string;
  description: string;
  endpoint?: string;
  modelId?: string;
  contextWindow?: string;
  costTier?: string;
  rackUnits: number;
  inputs: Array<{ label: string; direction: string; signalType: string; position: { row: number; col: number } }>;
  outputs: Array<{ label: string; direction: string; signalType: string; position: { row: number; col: number } }>;
}

export interface WirePreset {
  id: string;
  name: string;
  description: string;
  wires: WireConfig[];
  createdAt: string;
}

export interface MCPServerEntry {
  id: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
  enabled?: boolean;
}

export interface PersistedConfig {
  wires: WireConfig[];
  customMachines: CustomMachine[];
  customModels: CustomModel[];
  endpoints: Record<string, string>;
  wirePresets: WirePreset[];
  activePresetId: string | null;
  mcpServers: MCPServerEntry[];
}

function defaultConfig(): PersistedConfig {
  return {
    wires: [],
    customMachines: [],
    customModels: [],
    endpoints: {},
    wirePresets: [],
    activePresetId: null,
    mcpServers: [],
  };
}

export function loadConfig(): PersistedConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
      return { ...defaultConfig(), ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('Failed to load config.json, using defaults:', e);
  }
  return defaultConfig();
}

export function saveConfig(config: PersistedConfig): void {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

export function updateEnvKey(key: string, value: string): void {
  const envPath = path.resolve(__dirname, '../.env');
  let content = '';
  try {
    content = fs.readFileSync(envPath, 'utf-8');
  } catch {
    content = '';
  }

  const regex = new RegExp(`^${key}=.*$`, 'm');
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    content += `\n${key}=${value}`;
  }

  fs.writeFileSync(envPath, content, 'utf-8');

  // Update runtime env
  process.env[key] = value;
  (env as unknown as Record<string, string>)[key] = value;
}
