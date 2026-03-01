import { create } from 'zustand';
import type { PipelineNode, TraceEntry, InferResult } from '@/types/pipeline';
import type { RackModule, Cable } from '@/types/rack';
import { runInference } from '@/lib/api';

interface PipelineState {
  pipelineNodes: PipelineNode[];
  lastResult: InferResult | null;
  isRunning: boolean;
  error: string | null;
  highlightedNodeId: string | null;

  syncFromRack: (modules: RackModule[], cables: Cable[]) => void;
  run: (input: unknown) => Promise<InferResult | null>;
  highlightTraceNode: (nodeId: string | null) => void;
  clearResult: () => void;
}

export const usePipelineStore = create<PipelineState>((set, get) => ({
  pipelineNodes: [],
  lastResult: null,
  isRunning: false,
  error: null,
  highlightedNodeId: null,

  syncFromRack: (modules, cables) => {
    // Build pipeline from rack modules + cables
    // Walk from modules with no input cables to find the chain
    const cableByToPort = new Map<string, Cable>();
    const cableByFromPort = new Map<string, Cable>();

    for (const cable of cables) {
      cableByToPort.set(cable.toPortId, cable);
      cableByFromPort.set(cable.fromPortId, cable);
    }

    // Find entry module: first module whose first input has no cable
    const nodes: PipelineNode[] = [];
    const visited = new Set<string>();

    // Build a next-pointer map from cables: moduleA output -> moduleB input = moduleA.next = moduleB
    const moduleNextMap = new Map<string, string>();
    for (const cable of cables) {
      const fromPortParts = cable.fromPortId.split(':');
      const toPortParts = cable.toPortId.split(':');
      const fromModuleId = fromPortParts[0];
      const toModuleId = toPortParts[0];
      // First output cable determines "next"
      if (!moduleNextMap.has(fromModuleId)) {
        moduleNextMap.set(fromModuleId, toModuleId);
      }
    }

    // Find entry: modules with no input cables
    const modulesWithInput = new Set<string>();
    for (const cable of cables) {
      const toModuleId = cable.toPortId.split(':')[0];
      modulesWithInput.add(toModuleId);
    }

    let entryModuleId: string | undefined;
    for (const mod of modules) {
      if (!modulesWithInput.has(mod.id)) {
        entryModuleId = mod.id;
        break;
      }
    }

    // If no clear entry, use first module
    if (!entryModuleId && modules.length > 0) {
      entryModuleId = modules[0].id;
    }

    // Walk the chain
    let currentId = entryModuleId;
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const mod = modules.find(m => m.id === currentId);
      if (!mod) break;

      const def = mod.definitionType;
      const node: PipelineNode = {
        id: mod.id,
        role: def === 'control' ? 'control' : 'compute',
      };

      if (node.role === 'compute') {
        node.op = def;
      }

      if (node.role === 'compute' && mod.params.by !== undefined) {
        node.by = Number(mod.params.by);
      }

      const nextModId = moduleNextMap.get(currentId);
      if (nextModId) {
        node.next = nextModId;
      }

      nodes.push(node);
      currentId = nextModId;
    }

    // Also add unconnected modules (they exist but aren't wired)
    for (const mod of modules) {
      if (!visited.has(mod.id)) {
        const def = mod.definitionType;
        nodes.push({
          id: mod.id,
          role: def === 'control' ? 'control' : 'compute',
          ...(def !== 'control' ? { op: def } : {}),
        });
      }
    }

    set({ pipelineNodes: nodes });
  },

  run: async (input) => {
    const state = get();
    if (state.isRunning) return null;

    const entry = state.pipelineNodes[0]?.id;
    if (!entry) {
      set({ error: 'No pipeline nodes to execute' });
      return null;
    }

    set({ isRunning: true, error: null });

    try {
      const result = await runInference(input, state.pipelineNodes, entry);
      set({ lastResult: result, isRunning: false });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ error: msg, isRunning: false });
      return null;
    }
  },

  highlightTraceNode: (nodeId) => set({ highlightedNodeId: nodeId }),
  clearResult: () => set({ lastResult: null, error: null, highlightedNodeId: null }),
}));
