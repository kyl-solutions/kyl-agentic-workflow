import { useRackStore } from '@/store/rack';
import { getDefinition } from '@/lib/registry';
import { SIGNAL_COLORS } from '@/lib/colors';

export function InspectorPanel() {
  const { modules, cables, selectedModuleId, removeModule, updateModuleParam, toggleBypass, getCablesForModule } = useRackStore();
  const selectedModule = modules.find(m => m.id === selectedModuleId);
  const def = selectedModule ? getDefinition(selectedModule.definitionType) : null;
  const moduleCables = selectedModule ? getCablesForModule(selectedModule.id) : [];

  if (!selectedModule || !def) {
    return (
      <div className="p-3">
        <div className="text-[10px] font-mono font-bold tracking-widest text-white/50 mb-4">
          INSPECTOR
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-mono">
            <span className="text-white/40">Modules</span>
            <span className="text-white/70">{modules.length}</span>
          </div>
          <div className="flex justify-between text-xs font-mono">
            <span className="text-white/40">Cables</span>
            <span className="text-white/70">{cables.length}</span>
          </div>
        </div>
        <div className="mt-6 text-[10px] text-white/20 font-mono text-center">
          Select a module to inspect
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 space-y-4">
      <div className="text-[10px] font-mono font-bold tracking-widest text-white/50">
        INSPECTOR
      </div>

      {/* Module header */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: def.category === 'control' ? SIGNAL_COLORS.control : SIGNAL_COLORS.data }}
          />
          <span className="text-sm font-mono font-bold text-white/90">{def.name}</span>
          <span className="text-[10px] font-mono text-white/30 ml-auto">{selectedModule.id}</span>
        </div>
        <div className="text-[10px] text-white/40">{def.description}</div>
      </div>

      {/* Parameters */}
      {Object.keys(selectedModule.params).length > 0 && (
        <div className="space-y-2">
          <div className="text-[9px] font-mono tracking-widest text-white/30">PARAMETERS</div>
          {Object.entries(selectedModule.params).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2">
              <label className="text-[10px] font-mono text-white/50 w-12">{key}</label>
              <input
                type={typeof value === 'number' ? 'number' : 'text'}
                value={String(value ?? '')}
                onChange={e => {
                  const v = typeof value === 'number' ? Number(e.target.value) : e.target.value;
                  updateModuleParam(selectedModule.id, key, v);
                }}
                className="flex-1 bg-black/30 border border-white/10 rounded px-2 py-1 text-xs font-mono text-white/80 focus:outline-none focus:border-signal-trigger/50"
              />
            </div>
          ))}
        </div>
      )}

      {/* Connections */}
      <div className="space-y-2">
        <div className="text-[9px] font-mono tracking-widest text-white/30">CONNECTIONS</div>
        {moduleCables.length === 0 ? (
          <div className="text-[10px] text-white/20 font-mono">No cables connected</div>
        ) : (
          moduleCables.map(cable => (
            <div key={cable.id} className="flex items-center gap-2 text-[10px] font-mono">
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: SIGNAL_COLORS[cable.signalType] }}
              />
              <span className="text-white/50 truncate">{cable.fromPortId}</span>
              <span className="text-white/30">→</span>
              <span className="text-white/50 truncate">{cable.toPortId}</span>
            </div>
          ))
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2 pt-2 border-t border-white/5">
        <button
          onClick={() => toggleBypass(selectedModule.id)}
          className={`w-full text-xs font-mono py-1.5 rounded border transition-colors ${
            selectedModule.bypassed
              ? 'bg-signal-error/10 border-signal-error/30 text-signal-error'
              : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
          }`}
        >
          {selectedModule.bypassed ? 'BYPASSED' : 'BYPASS'}
        </button>
        <button
          onClick={() => removeModule(selectedModule.id)}
          className="w-full text-xs font-mono py-1.5 rounded border border-signal-error/20 text-signal-error/60 hover:bg-signal-error/10 transition-colors"
        >
          REMOVE MODULE
        </button>
      </div>
    </div>
  );
}
