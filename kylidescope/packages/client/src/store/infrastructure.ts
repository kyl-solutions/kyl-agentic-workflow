import { create } from 'zustand';
import type { MachineInstance, ModelInstance, Wire } from '@/types/machine';
import type { ProcessingModuleInstance, ProcessingModuleDefinition } from '@/types/processor';
import type { Port } from '@/types/rack';
import { MACHINES } from '@/lib/machines';
import { INFERENCE_MODELS } from '@/lib/models';
import { BUILTIN_PROCESSORS } from '@/lib/processors';
import { WIRE_PRESETS } from '@/lib/presets';
import type { WirePreset } from '@/lib/presets';

function portId(ownerId: string, label: string, dir: string) {
  return `${ownerId}:${dir}:${label}`;
}

function instantiateMachines(): MachineInstance[] {
  return MACHINES.map(m => ({
    ...m,
    outputPorts: m.outputs.map(p => ({
      ...p,
      id: portId(m.id, p.label, 'output'),
      moduleId: m.id,
      connected: false,
    })),
  }));
}

function instantiateModels(): ModelInstance[] {
  return INFERENCE_MODELS.map(m => ({
    ...m,
    inputPorts: m.inputs.map(p => ({
      ...p,
      id: portId(m.id, p.label, 'input'),
      moduleId: m.id,
      connected: false,
    })),
    outputPorts: m.outputs.map(p => ({
      ...p,
      id: portId(m.id, p.label, 'output'),
      moduleId: m.id,
      connected: false,
    })),
    enabled: true,
  }));
}

function instantiateProcessors(): ProcessingModuleInstance[] {
  return BUILTIN_PROCESSORS.map(p => ({
    ...p,
    inputPorts: p.inputs.map(pt => ({
      ...pt,
      id: portId(p.id, pt.label, 'input'),
      moduleId: p.id,
      connected: false,
    })),
    outputPorts: p.outputs.map(pt => ({
      ...pt,
      id: portId(p.id, pt.label, 'output'),
      moduleId: p.id,
      connected: false,
    })),
    enabled: true,
    bypassed: false,
    status: 'active' as const,
  }));
}

type ViewMode = 'front' | 'back';

interface InfraState {
  machines: MachineInstance[];
  models: ModelInstance[];
  processors: ProcessingModuleInstance[];
  wires: Wire[];
  viewMode: ViewMode;
  isFlipping: boolean;
  selectedMachineId: string | null;
  selectedModelId: string | null;
  selectedProcessorId: string | null;
  activePresetId: string | null;
  cablesVisible: boolean;

  // Connection state
  pendingPortId: string | null;

  setViewMode: (mode: ViewMode) => void;
  toggleCables: () => void;
  selectMachine: (id: string | null) => void;
  selectModel: (id: string | null) => void;
  selectProcessor: (id: string | null) => void;
  toggleModelEnabled: (id: string) => void;
  toggleProcessorEnabled: (id: string) => void;
  toggleProcessorBypassed: (id: string) => void;

  // Wiring
  startWire: (portId: string) => void;
  completeWire: (targetPortId: string) => boolean;
  cancelWire: () => void;
  removeWire: (wireId: string) => void;

  // Dynamic add
  addMachine: (def: import('@/types/machine').MachineDefinition) => void;
  addModel: (def: import('@/types/machine').InferenceModelDefinition) => void;
  addProcessor: (def: ProcessingModuleDefinition) => void;
  removeProcessor: (processorId: string) => void;

  // Auto-wire & presets
  autoWireChain: (machineId: string, modelId: string) => void;
  clearAllWires: () => void;
  applyPreset: (presetId: string) => void;

  // Health + hydration
  hydrateWires: (wires: Array<{ id: string; fromPortId: string; toPortId: string; signalType: string }>) => void;
  updateMachineStatus: (machineId: string, status: 'online' | 'offline' | 'standby') => void;
  updateModelHealth: (health: Record<string, boolean>) => void;

  // Helpers
  getPort: (portId: string) => Port | undefined;
  getWiresForEntity: (entityId: string) => Wire[];

  // Chain resolution helper
  getChainForMachine: (machineId: string) => {
    processors: ProcessingModuleInstance[];
    modelId: string | null;
    totalTokens: number;
  };
}

export const useInfraStore = create<InfraState>((set, get) => ({
  machines: instantiateMachines(),
  models: instantiateModels(),
  processors: instantiateProcessors(),
  wires: [],
  viewMode: 'front',
  isFlipping: false,
  selectedMachineId: null,
  selectedModelId: null,
  selectedProcessorId: null,
  activePresetId: null,
  cablesVisible: true,
  pendingPortId: null,

  setViewMode: (mode) => {
    const s = get();
    const totalModules = s.machines.length + s.models.length + s.processors.length;
    const flipDuration = totalModules * 60 + 700; // stagger + base + buffer
    set({ viewMode: mode, isFlipping: true });
    setTimeout(() => set({ isFlipping: false }), flipDuration);
  },
  toggleCables: () => set(s => ({ cablesVisible: !s.cablesVisible })),

  selectMachine: (id) => set({ selectedMachineId: id, selectedModelId: null, selectedProcessorId: null }),
  selectModel: (id) => set({ selectedModelId: id, selectedMachineId: null, selectedProcessorId: null }),
  selectProcessor: (id) => set({ selectedProcessorId: id, selectedMachineId: null, selectedModelId: null }),

  toggleModelEnabled: (id) => {
    set(s => ({
      models: s.models.map(m => m.id === id ? { ...m, enabled: !m.enabled } : m),
    }));
  },

  toggleProcessorEnabled: (id) => {
    set(s => ({
      processors: s.processors.map(p => p.id === id ? { ...p, enabled: !p.enabled } : p),
    }));
  },

  toggleProcessorBypassed: (id) => {
    set(s => ({
      processors: s.processors.map(p => p.id === id ? { ...p, bypassed: !p.bypassed } : p),
    }));
  },

  startWire: (pId) => set({ pendingPortId: pId }),

  completeWire: (targetPortId) => {
    const state = get();
    const sourceId = state.pendingPortId;
    if (!sourceId || sourceId === targetPortId) {
      set({ pendingPortId: null });
      return false;
    }

    const sourcePort = state.getPort(sourceId);
    const targetPort = state.getPort(targetPortId);
    if (!sourcePort || !targetPort) {
      set({ pendingPortId: null });
      return false;
    }

    // Must connect output → input
    let fromPort = sourcePort;
    let toPort = targetPort;
    if (sourcePort.direction === 'input' && targetPort.direction === 'output') {
      fromPort = targetPort;
      toPort = sourcePort;
    } else if (sourcePort.direction === targetPort.direction) {
      set({ pendingPortId: null });
      return false;
    }

    // Don't connect to self
    if (fromPort.moduleId === toPort.moduleId) {
      set({ pendingPortId: null });
      return false;
    }

    const wireId = `w${Date.now()}`;
    set(s => {
      // Remove existing wire to this input
      const wires = s.wires.filter(w => w.toPortId !== toPort.id);
      wires.push({
        id: wireId,
        fromPortId: fromPort.id,
        toPortId: toPort.id,
        signalType: fromPort.signalType,
      });

      // Update connected status
      const connected = new Set<string>();
      wires.forEach(w => { connected.add(w.fromPortId); connected.add(w.toPortId); });

      return {
        wires,
        pendingPortId: null,
        ...updateConnectedStatus(s, wires, connected),
      };
    });
    return true;
  },

  cancelWire: () => set({ pendingPortId: null }),

  removeWire: (wireId) => {
    set(s => {
      const wires = s.wires.filter(w => w.id !== wireId);
      const connected = new Set<string>();
      wires.forEach(w => { connected.add(w.fromPortId); connected.add(w.toPortId); });

      return {
        wires,
        ...updateConnectedStatus(s, wires, connected),
      };
    });
  },

  addMachine: (def) => {
    const instance: MachineInstance = {
      ...def,
      outputPorts: def.outputs.map(p => ({
        ...p,
        id: portId(def.id, p.label, 'output'),
        moduleId: def.id,
        connected: false,
      })),
    };
    set(s => ({ machines: [...s.machines, instance] }));
  },

  addModel: (def) => {
    const instance: ModelInstance = {
      ...def,
      inputPorts: def.inputs.map(p => ({
        ...p,
        id: portId(def.id, p.label, 'input'),
        moduleId: def.id,
        connected: false,
      })),
      outputPorts: def.outputs.map(p => ({
        ...p,
        id: portId(def.id, p.label, 'output'),
        moduleId: def.id,
        connected: false,
      })),
      enabled: true,
    };
    set(s => ({ models: [...s.models, instance] }));
  },

  addProcessor: (def) => {
    const instance: ProcessingModuleInstance = {
      ...def,
      inputPorts: def.inputs.map(p => ({
        ...p,
        id: portId(def.id, p.label, 'input'),
        moduleId: def.id,
        connected: false,
      })),
      outputPorts: def.outputs.map(p => ({
        ...p,
        id: portId(def.id, p.label, 'output'),
        moduleId: def.id,
        connected: false,
      })),
      enabled: true,
      bypassed: false,
      status: 'active',
    };
    set(s => ({ processors: [...s.processors, instance] }));
  },

  removeProcessor: (processorId) => {
    set(s => {
      // Remove processor and any wires connected to it
      const filteredProcessors = s.processors.filter(p => p.id !== processorId);
      const wires = s.wires.filter(w =>
        !w.fromPortId.startsWith(processorId + ':') &&
        !w.toPortId.startsWith(processorId + ':')
      );
      const connected = new Set<string>();
      wires.forEach(w => { connected.add(w.fromPortId); connected.add(w.toPortId); });

      const updated = updateConnectedStatus(
        { ...s, processors: filteredProcessors },
        wires,
        connected
      );
      return { ...updated, wires };
    });
  },

  autoWireChain: (machineId, modelId) => {
    const CHAIN_ORDER: import('@/types/processor').ProcessorCategory[] = ['guard', 'context', 'skills', 'agent', 'memory'];
    set(s => {
      // Get active processors ordered by category, then by weight descending
      const activeProcs = s.processors
        .filter(p => p.enabled && !p.bypassed)
        .sort((a, b) => {
          const catDiff = CHAIN_ORDER.indexOf(a.category) - CHAIN_ORDER.indexOf(b.category);
          if (catDiff !== 0) return catDiff;
          return b.weight - a.weight;
        });

      const wires: Wire[] = [];
      let prevOwnerId = machineId;
      let wireCounter = Date.now();

      for (const proc of activeProcs) {
        wires.push({
          id: `w${wireCounter++}`,
          fromPortId: `${prevOwnerId}:output:PROMPT`,
          toPortId: `${proc.id}:input:PROMPT`,
          signalType: 'data',
        });
        prevOwnerId = proc.id;
      }

      // Last link → model
      wires.push({
        id: `w${wireCounter++}`,
        fromPortId: `${prevOwnerId}:output:PROMPT`,
        toPortId: `${modelId}:input:PROMPT`,
        signalType: 'data',
      });

      const connected = new Set<string>();
      wires.forEach(w => { connected.add(w.fromPortId); connected.add(w.toPortId); });

      return {
        wires,
        ...updateConnectedStatus(s, wires, connected),
      };
    });
  },

  clearAllWires: () => {
    set(s => ({
      wires: [],
      activePresetId: null,
      ...updateConnectedStatus(s, [], new Set()),
    }));
  },

  applyPreset: (presetId) => {
    const preset = WIRE_PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    const enabledSet = new Set(preset.processorIds);

    // 1) Toggle processors to match preset
    set(s => ({
      processors: s.processors.map(p => ({
        ...p,
        enabled: enabledSet.has(p.id),
        bypassed: false,
      })),
      activePresetId: presetId,
    }));

    // 2) Auto-wire with the first online machine + first enabled model
    const s = get();
    const machine = s.machines.find(m => m.status === 'online') || s.machines[0];
    const model = s.models.find(m => m.enabled) || s.models[0];
    if (machine && model) {
      get().autoWireChain(machine.id, model.id);
    }
  },

  hydrateWires: (wireConfigs) => {
    set(s => {
      const wires: Wire[] = wireConfigs.map(w => ({
        id: w.id,
        fromPortId: w.fromPortId,
        toPortId: w.toPortId,
        signalType: w.signalType as Wire['signalType'],
      }));

      const connected = new Set<string>();
      wires.forEach(w => { connected.add(w.fromPortId); connected.add(w.toPortId); });

      return {
        wires,
        ...updateConnectedStatus(s, wires, connected),
      };
    });
  },

  updateMachineStatus: (machineId, status) => {
    set(s => ({
      machines: s.machines.map(m =>
        m.id === machineId ? { ...m, status } : m
      ),
    }));
  },

  updateModelHealth: (health) => {
    set(s => ({
      models: s.models.map(m => {
        if (m.id in health) {
          return { ...m, enabled: health[m.id] };
        }
        return m;
      }),
    }));
  },

  getPort: (pId) => {
    for (const m of get().machines) {
      for (const p of m.outputPorts) if (p.id === pId) return p;
    }
    for (const m of get().models) {
      for (const p of [...m.inputPorts, ...m.outputPorts]) if (p.id === pId) return p;
    }
    for (const proc of get().processors) {
      for (const p of [...proc.inputPorts, ...proc.outputPorts]) if (p.id === pId) return p;
    }
    return undefined;
  },

  getWiresForEntity: (entityId) => {
    return get().wires.filter(w =>
      w.fromPortId.startsWith(entityId + ':') || w.toPortId.startsWith(entityId + ':')
    );
  },

  getChainForMachine: (machineId) => {
    const state = get();
    const processorIds = new Set(state.processors.map(p => p.id));
    const modelIds = new Set(state.models.map(m => m.id));
    const chain: ProcessingModuleInstance[] = [];
    let currentId = machineId;
    const visited = new Set<string>();

    for (let i = 0; i < 20; i++) {
      if (visited.has(currentId)) break;
      visited.add(currentId);

      const wire = state.wires.find(w =>
        w.fromPortId.startsWith(currentId + ':') &&
        w.fromPortId.includes(':output:') &&
        w.signalType === 'data'
      );
      if (!wire) break;

      const nextId = wire.toPortId.split(':')[0];

      if (processorIds.has(nextId)) {
        const proc = state.processors.find(p => p.id === nextId);
        if (proc && proc.enabled && !proc.bypassed) {
          chain.push(proc);
        }
        currentId = nextId;
        continue;
      }

      if (modelIds.has(nextId)) {
        return {
          processors: chain,
          modelId: nextId,
          totalTokens: chain.reduce((sum, p) => sum + p.tokenEstimate, 0),
        };
      }

      break;
    }

    // Fallback: direct machine → model wire
    const directWire = state.wires.find(w =>
      w.fromPortId.startsWith(machineId + ':') &&
      w.signalType === 'data' &&
      modelIds.has(w.toPortId.split(':')[0])
    );

    return {
      processors: chain,
      modelId: directWire ? directWire.toPortId.split(':')[0] : null,
      totalTokens: chain.reduce((sum, p) => sum + p.tokenEstimate, 0),
    };
  },
}));

// ─── Shared helper ──────────────────────────────────────────────────────────

/** Update connected status on all port arrays across machines, models, and processors */
function updateConnectedStatus(
  s: { machines: MachineInstance[]; models: ModelInstance[]; processors: ProcessingModuleInstance[] },
  _wires: Wire[],
  connected: Set<string>
) {
  return {
    machines: s.machines.map(m => ({
      ...m,
      outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
    })),
    models: s.models.map(m => ({
      ...m,
      inputPorts: m.inputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
      outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
    })),
    processors: s.processors.map(proc => ({
      ...proc,
      inputPorts: proc.inputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
      outputPorts: proc.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
    })),
  };
}
