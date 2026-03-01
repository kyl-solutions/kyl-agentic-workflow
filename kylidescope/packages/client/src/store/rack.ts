import { create } from 'zustand';
import type { RackModule, Cable, RackView, Port } from '@/types/rack';
import { getDefinition } from '@/lib/registry';

let nextId = 1;
function uid() {
  return `m${nextId++}`;
}
function portId(moduleId: string, label: string, dir: string) {
  return `${moduleId}:${dir}:${label}`;
}

interface RackState {
  modules: RackModule[];
  cables: Cable[];
  view: RackView;
  selectedModuleId: string | null;
  cablesVisible: boolean;

  // Connection mode
  pendingConnectionPortId: string | null;

  addModule: (definitionType: string, position?: number) => RackModule | null;
  removeModule: (moduleId: string) => void;
  reorderModules: (fromIndex: number, toIndex: number) => void;
  selectModule: (moduleId: string | null) => void;
  setView: (view: RackView) => void;
  toggleCablesVisible: () => void;
  updateModuleParam: (moduleId: string, key: string, value: unknown) => void;
  toggleBypass: (moduleId: string) => void;

  // Cable operations
  startConnection: (portId: string) => void;
  completeConnection: (targetPortId: string) => boolean;
  cancelConnection: () => void;
  disconnectCable: (cableId: string) => void;
  disconnectPort: (portId: string) => void;

  // Helpers
  getModule: (moduleId: string) => RackModule | undefined;
  getPort: (portId: string) => Port | undefined;
  getCablesForModule: (moduleId: string) => Cable[];
}

export const useRackStore = create<RackState>((set, get) => ({
  modules: [],
  cables: [],
  view: 'front',
  selectedModuleId: null,
  cablesVisible: true,
  pendingConnectionPortId: null,

  addModule: (definitionType, position) => {
    const def = getDefinition(definitionType);
    if (!def) return null;

    const id = uid();
    const mod: RackModule = {
      id,
      definitionType,
      position: position ?? get().modules.length,
      params: { ...def.defaultParams },
      inputs: def.inputs.map(p => ({
        ...p,
        id: portId(id, p.label, 'input'),
        moduleId: id,
        connected: false,
      })),
      outputs: def.outputs.map(p => ({
        ...p,
        id: portId(id, p.label, 'output'),
        moduleId: id,
        connected: false,
      })),
      enabled: true,
      bypassed: false,
    };

    set(state => {
      const modules = [...state.modules];
      const insertAt = position ?? modules.length;
      modules.splice(insertAt, 0, mod);
      // Reindex positions
      modules.forEach((m, i) => (m.position = i));
      return { modules };
    });

    return mod;
  },

  removeModule: (moduleId) => {
    set(state => {
      const modulePorts = new Set<string>();
      const mod = state.modules.find(m => m.id === moduleId);
      if (mod) {
        mod.inputs.forEach(p => modulePorts.add(p.id));
        mod.outputs.forEach(p => modulePorts.add(p.id));
      }

      const cables = state.cables.filter(
        c => !modulePorts.has(c.fromPortId) && !modulePorts.has(c.toPortId)
      );
      const modules = state.modules
        .filter(m => m.id !== moduleId)
        .map((m, i) => ({ ...m, position: i }));

      return {
        modules,
        cables,
        selectedModuleId: state.selectedModuleId === moduleId ? null : state.selectedModuleId,
      };
    });
  },

  reorderModules: (fromIndex, toIndex) => {
    set(state => {
      const modules = [...state.modules];
      const [moved] = modules.splice(fromIndex, 1);
      modules.splice(toIndex, 0, moved);
      modules.forEach((m, i) => (m.position = i));
      return { modules };
    });
  },

  selectModule: (moduleId) => set({ selectedModuleId: moduleId }),

  setView: (view) => set({ view }),

  toggleCablesVisible: () => set(state => ({ cablesVisible: !state.cablesVisible })),

  updateModuleParam: (moduleId, key, value) => {
    set(state => ({
      modules: state.modules.map(m =>
        m.id === moduleId ? { ...m, params: { ...m.params, [key]: value } } : m
      ),
    }));
  },

  toggleBypass: (moduleId) => {
    set(state => ({
      modules: state.modules.map(m =>
        m.id === moduleId ? { ...m, bypassed: !m.bypassed } : m
      ),
    }));
  },

  startConnection: (pId) => {
    set({ pendingConnectionPortId: pId });
  },

  completeConnection: (targetPortId) => {
    const state = get();
    const sourcePortId = state.pendingConnectionPortId;
    if (!sourcePortId || sourcePortId === targetPortId) {
      set({ pendingConnectionPortId: null });
      return false;
    }

    const sourcePort = state.getPort(sourcePortId);
    const targetPort = state.getPort(targetPortId);
    if (!sourcePort || !targetPort) {
      set({ pendingConnectionPortId: null });
      return false;
    }

    // Must connect output -> input
    let fromPort = sourcePort;
    let toPort = targetPort;
    if (sourcePort.direction === 'input' && targetPort.direction === 'output') {
      fromPort = targetPort;
      toPort = sourcePort;
    } else if (sourcePort.direction === targetPort.direction) {
      set({ pendingConnectionPortId: null });
      return false;
    }

    // Can't connect same module
    if (fromPort.moduleId === toPort.moduleId) {
      set({ pendingConnectionPortId: null });
      return false;
    }

    // Check if target already has a cable
    const existingCable = state.cables.find(c => c.toPortId === toPort.id);
    const cableId = `c${Date.now()}`;

    set(state => {
      let cables = existingCable
        ? state.cables.filter(c => c.id !== existingCable.id)
        : [...state.cables];

      cables = [...cables, {
        id: cableId,
        fromPortId: fromPort.id,
        toPortId: toPort.id,
        signalType: fromPort.signalType,
      }];

      // Update port connected status
      const connectedPorts = new Set<string>();
      cables.forEach(c => { connectedPorts.add(c.fromPortId); connectedPorts.add(c.toPortId); });

      const modules = state.modules.map(m => ({
        ...m,
        inputs: m.inputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
        outputs: m.outputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
      }));

      return { cables, modules, pendingConnectionPortId: null };
    });

    return true;
  },

  cancelConnection: () => set({ pendingConnectionPortId: null }),

  disconnectCable: (cableId) => {
    set(state => {
      const cables = state.cables.filter(c => c.id !== cableId);
      const connectedPorts = new Set<string>();
      cables.forEach(c => { connectedPorts.add(c.fromPortId); connectedPorts.add(c.toPortId); });

      const modules = state.modules.map(m => ({
        ...m,
        inputs: m.inputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
        outputs: m.outputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
      }));

      return { cables, modules };
    });
  },

  disconnectPort: (pId) => {
    set(state => {
      const cables = state.cables.filter(c => c.fromPortId !== pId && c.toPortId !== pId);
      const connectedPorts = new Set<string>();
      cables.forEach(c => { connectedPorts.add(c.fromPortId); connectedPorts.add(c.toPortId); });

      const modules = state.modules.map(m => ({
        ...m,
        inputs: m.inputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
        outputs: m.outputs.map(p => ({ ...p, connected: connectedPorts.has(p.id) })),
      }));

      return { cables, modules };
    });
  },

  getModule: (moduleId) => get().modules.find(m => m.id === moduleId),
  getPort: (pId) => {
    for (const m of get().modules) {
      for (const p of [...m.inputs, ...m.outputs]) {
        if (p.id === pId) return p;
      }
    }
    return undefined;
  },
  getCablesForModule: (moduleId) => {
    const mod = get().modules.find(m => m.id === moduleId);
    if (!mod) return [];
    const portIds = new Set([...mod.inputs.map(p => p.id), ...mod.outputs.map(p => p.id)]);
    return get().cables.filter(c => portIds.has(c.fromPortId) || portIds.has(c.toPortId));
  },
}));
