import type { Port, PortTemplate, SignalType } from './rack';

export type MachineRole = 'ui' | 'dev' | 'creative' | 'client';

export interface ResourceLink {
  label: string;
  path: string;
  type: 'folder' | 'file' | 'vault' | 'repo' | 'url';
}

export interface MachineDefinition {
  id: string;
  name: string;
  role: MachineRole;
  description: string;
  hardware: string;
  ram: string;
  status: 'online' | 'offline' | 'standby';
  resources: ResourceLink[];
  outputs: PortTemplate[];
}

export interface MachineInstance extends MachineDefinition {
  outputPorts: Port[];
}

export type ModelProvider = 'api' | 'local';

export interface InferenceModelDefinition {
  id: string;
  name: string;
  provider: ModelProvider;
  category: 'llm' | 'vision' | 'image' | 'audio' | 'code';
  description: string;
  endpoint?: string;
  modelId?: string;
  contextWindow?: string;
  costTier?: 'free' | 'low' | 'medium' | 'high';
  inputs: PortTemplate[];
  outputs: PortTemplate[];
  rackUnits: 1 | 2 | 3;
}

export interface ModelInstance extends InferenceModelDefinition {
  inputPorts: Port[];
  outputPorts: Port[];
  enabled: boolean;
}

// A wire connects a machine output to a model input (or model output back to machine)
export interface Wire {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: SignalType;
  label?: string;
}

export type WireState = 'idle' | 'active' | 'streaming' | 'complete';
