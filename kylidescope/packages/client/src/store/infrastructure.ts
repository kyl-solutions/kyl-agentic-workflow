import { create } from 'zustand';
import type { MachineInstance, ModelInstance, Wire } from '@/types/machine';
import type { Port } from '@/types/rack';
import { MACHINES } from '@/lib/machines';
import { INFERENCE_MODELS } from '@/lib/models';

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

type ViewMode = 'front' | 'back';

interface InfraState {
  machines: MachineInstance[];
  models: ModelInstance[];
  wires: Wire[];
  viewMode: ViewMode;
  selectedMachineId: string | null;
  selectedModelId: string | null;
  cablesVisible: boolean;

  // Connection state
  pendingPortId: string | null;

  setViewMode: (mode: ViewMode) => void;
  toggleCables: () => void;
  selectMachine: (id: string | null) => void;
  selectModel: (id: string | null) => void;
  toggleModelEnabled: (id: string) => void;

  // Wiring
  startWire: (portId: string) => void;
  completeWire: (targetPortId: string) => boolean;
  cancelWire: () => void;
  removeWire: (wireId: string) => void;

  // Dynamic add
  addMachine: (def: import('@/types/machine').MachineDefinition) => void;
  addModel: (def: import('@/types/machine').InferenceModelDefinition) => void;

  // Health + hydration
  hydrateWires: (wires: Array<{ id: string; fromPortId: string; toPortId: string; signalType: string }>) => void;
  updateMachineStatus: (machineId: string, status: 'online' | 'offline' | 'standby') => void;
  updateModelHealth: (health: Record<string, boolean>) => void;

  // Helpers
  getPort: (portId: string) => Port | undefined;
  getWiresForEntity: (entityId: string) => Wire[];
}

export const useInfraStore = create<InfraState>((set, get) => ({
  machines: instantiateMachines(),
  models: instantiateModels(),
  wires: [],
  viewMode: 'front',
  selectedMachineId: null,
  selectedModelId: null,
  cablesVisible: true,
  pendingPortId: null,

  setViewMode: (mode) => set({ viewMode: mode }),
  toggleCables: () => set(s => ({ cablesVisible: !s.cablesVisible })),

  selectMachine: (id) => set({ selectedMachineId: id, selectedModelId: null }),
  selectModel: (id) => set({ selectedModelId: id, selectedMachineId: null }),

  toggleModelEnabled: (id) => {
    set(s => ({
      models: s.models.map(m => m.id === id ? { ...m, enabled: !m.enabled } : m),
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
        machines: s.machines.map(m => ({
          ...m,
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
        models: s.models.map(m => ({
          ...m,
          inputPorts: m.inputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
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
        machines: s.machines.map(m => ({
          ...m,
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
        models: s.models.map(m => ({
          ...m,
          inputPorts: m.inputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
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
        machines: s.machines.map(m => ({
          ...m,
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
        models: s.models.map(m => ({
          ...m,
          inputPorts: m.inputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
          outputPorts: m.outputPorts.map(p => ({ ...p, connected: connected.has(p.id) })),
        })),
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
    return undefined;
  },

  getWiresForEntity: (entityId) => {
    return get().wires.filter(w =>
      w.fromPortId.startsWith(entityId + ':') || w.toPortId.startsWith(entityId + ':')
    );
  },
}));
