import type { PipelineNode } from '../engine/pipeline';

export interface PipelineAnalysis {
  nodeCount: number;
  roles: Record<string, number>;
  ops: Record<string, number>;
  suggestedAdapters: Array<{ op: string; adapter: string }>;
  notes: string[];
  recommendations: string[];
}

const adapterMap: Record<string, string> = {
  uppercase: 'text-transform-cpu',
  reverse: 'text-transform-cpu',
  increment: 'numeric-cpu',
  image_resize: 'gpu-adapter',
  infer_model: 'ml-accel-node',
};

export function analyzePipeline(pipeline: PipelineNode[]): PipelineAnalysis {
  const result: PipelineAnalysis = {
    nodeCount: 0,
    roles: {},
    ops: {},
    suggestedAdapters: [],
    notes: [],
    recommendations: [],
  };

  if (!Array.isArray(pipeline)) return result;

  result.nodeCount = pipeline.length;
  const opsSeen = new Set<string>();

  for (const node of pipeline) {
    const role = node.role || 'compute';
    result.roles[role] = (result.roles[role] || 0) + 1;
    if (node.op) {
      result.ops[node.op] = (result.ops[node.op] || 0) + 1;
      opsSeen.add(node.op);
    }
  }

  for (const op of opsSeen) {
    const adapter = adapterMap[op] || 'generic-service';
    result.suggestedAdapters.push({ op, adapter });
  }

  if (result.roles['control']) {
    result.notes.push('Control nodes detected — orchestration layer active.');
  }
  if (result.suggestedAdapters.length === 0) {
    result.notes.push('No compute ops detected — pipeline may be incomplete.');
  }

  if (result.roles['control']) {
    result.recommendations.push('Ensure control nodes have downstream compute connections.');
  }
  if (result.suggestedAdapters.some(s => s.adapter.includes('gpu') || s.adapter.includes('ml-accel'))) {
    result.recommendations.push('Provision GPU/ML acceleration nodes for heavy ops.');
  }
  if (result.suggestedAdapters.some(s => s.adapter === 'generic-service')) {
    result.recommendations.push('Implement adapters for unknown ops (wrap as HTTP microservices).');
  }

  return result;
}
