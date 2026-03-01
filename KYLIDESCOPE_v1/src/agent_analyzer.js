// Lightweight analyzer for pipeline JSON. Produces capability requirements and recommendations.
function analyzePipeline(pipeline) {
  const result = { nodeCount: 0, roles: {}, ops: {}, suggestedAdapters: [], notes: [] };
  if (!Array.isArray(pipeline)) return result;
  result.nodeCount = pipeline.length;
  const opsSeen = new Set();
  pipeline.forEach(node => {
    const role = node.role || 'compute';
    result.roles[role] = (result.roles[role] || 0) + 1;
    if (node.op) {
      result.ops[node.op] = (result.ops[node.op] || 0) + 1;
      opsSeen.add(node.op);
    }
  });

  // Map ops to suggested adapters/backends
  const adapterMap = {
    uppercase: 'text-transform-cpu',
    reverse: 'text-transform-cpu',
    increment: 'numeric-cpu',
    image_resize: 'gpu-adapter',
    infer_model: 'ml-accel-node',
  };
  opsSeen.forEach(op => {
    if (adapterMap[op]) result.suggestedAdapters.push({ op, adapter: adapterMap[op] });
    else result.suggestedAdapters.push({ op, adapter: 'generic-service' });
  });

  if (result.roles['control']) result.notes.push('Found control nodes — orchestration layer required (message bus / control-plane).');
  if (result.suggestedAdapters.length === 0) result.notes.push('No compute ops detected — pipeline may be incomplete.');

  // Provide concise next steps (human-friendly)
  result.recommendations = [];
  if (result.roles['control']) result.recommendations.push('Add a lightweight orchestrator (Redis pub/sub or HTTP control-plane) to route and manage state.');
  if (result.suggestedAdapters.some(s => s.adapter.includes('gpu-adapter') || s.adapter.includes('ml-accel'))) result.recommendations.push('Provision GPU/ML acceleration nodes for heavy ops.');
  if (result.suggestedAdapters.some(s => s.adapter === 'generic-service')) result.recommendations.push('Implement adapters for unknown ops (wrap as HTTP microservices).');

  return result;
}

module.exports = { analyzePipeline };
