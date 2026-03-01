export type SignalType = 'data' | 'control' | 'error' | 'trigger';

export type PortDirection = 'input' | 'output';

export type RackUnitSize = 1 | 2 | 3 | 4;

export interface PortTemplate {
  label: string;
  direction: PortDirection;
  signalType: SignalType;
  position: { row: number; col: number };
}

export interface Port extends PortTemplate {
  id: string;
  moduleId: string;
  connected: boolean;
}

export interface Cable {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: SignalType;
}

export interface ModuleDefinition {
  type: string;
  category: 'control' | 'compute' | 'io' | 'utility';
  name: string;
  description: string;
  rackUnits: RackUnitSize;
  inputs: PortTemplate[];
  outputs: PortTemplate[];
  defaultParams: Record<string, unknown>;
}

export interface RackModule {
  id: string;
  definitionType: string;
  position: number;
  params: Record<string, unknown>;
  inputs: Port[];
  outputs: Port[];
  enabled: boolean;
  bypassed: boolean;
  label?: string;
}

export type RackView = 'front' | 'back';
