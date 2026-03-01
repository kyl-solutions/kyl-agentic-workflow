export type NodeRole = 'control' | 'compute';

export interface PipelineNode {
  id: string;
  role: NodeRole;
  op?: string;
  next?: string;
  routeTo?: string;
  by?: number;
}

export interface TraceEntry {
  id: string;
  role: NodeRole;
  op?: string;
  action?: string;
  before?: unknown;
  after?: unknown;
  data?: unknown;
  note?: string;
}

export interface InferResult {
  output: unknown;
  trace: TraceEntry[];
}

export interface PipelineDefinition {
  pipeline: PipelineNode[];
  entry: string;
}
