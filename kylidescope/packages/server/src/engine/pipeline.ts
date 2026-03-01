import { defaultNodes, type ComputeFunction } from './nodes';

export type NodeRole = 'control' | 'compute';

export interface PipelineNode {
  id: string;
  role: NodeRole;
  op?: string;
  next?: string;
  routeTo?: string;
  by?: number;
  [key: string]: unknown;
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

export class PipelineEngine {
  private registry: Map<string, ComputeFunction>;

  constructor() {
    this.registry = new Map();
    for (const [op, fn] of Object.entries(defaultNodes)) {
      this.registry.set(op, fn);
    }
  }

  registerNode(op: string, fn: ComputeFunction): void {
    this.registry.set(op, fn);
  }

  execute(input: unknown, pipeline: PipelineNode[], entry?: string): InferResult {
    const map = new Map<string, PipelineNode>();
    for (const node of pipeline) {
      map.set(node.id, node);
    }

    const trace: TraceEntry[] = [];
    let currentId: string | undefined = entry || pipeline[0]?.id;
    let data = input;
    const visited = new Set<string>();

    while (currentId) {
      if (visited.has(currentId)) {
        trace.push({ id: currentId, role: 'control', note: 'loop-detected' });
        break;
      }
      visited.add(currentId);

      const node = map.get(currentId);
      if (!node) {
        trace.push({ id: currentId, role: 'compute', note: 'missing-node' });
        break;
      }

      if (node.role === 'control') {
        trace.push({ id: node.id, role: 'control', action: 'orchestrate', data });
        currentId = (node.routeTo || node.next) as string | undefined;
        continue;
      }

      // Compute node
      const op = node.op || 'noop';
      trace.push({ id: node.id, role: 'compute', op, before: data });

      const fn = this.registry.get(op);
      if (fn) {
        const params: Record<string, unknown> = {};
        if (node.by !== undefined) params.by = node.by;
        data = fn(data, params);
      }

      trace.push({ id: node.id, role: 'compute', op, after: data });
      currentId = node.next;
    }

    return { output: data, trace };
  }
}
