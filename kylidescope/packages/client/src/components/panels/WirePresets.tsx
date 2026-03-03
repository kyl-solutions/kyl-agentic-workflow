import { useState, useEffect } from 'react';
import { useInfraStore } from '@/store/infrastructure';

const BASE = '/api';

interface WirePreset {
  id: string;
  name: string;
  description: string;
  wires: Array<{ id: string; fromPortId: string; toPortId: string; signalType: string }>;
  createdAt: string;
}

export function WirePresets() {
  const [presets, setPresets] = useState<WirePreset[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const { wires, hydrateWires } = useInfraStore();

  const fetchPresets = async () => {
    try {
      const res = await fetch(`${BASE}/config/presets`);
      if (!res.ok) return;
      const data = await res.json();
      setPresets(data.presets || []);
      setActivePresetId(data.activePresetId || null);
    } catch {
      // Silent
    }
  };

  useEffect(() => {
    fetchPresets();
  }, []);

  const savePreset = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/config/presets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() }),
      });
      if (res.ok) {
        setNewName('');
        setNewDesc('');
        setShowSave(false);
        await fetchPresets();
      }
    } catch {
      // Silent
    }
    setLoading(false);
  };

  const loadPreset = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/config/presets/${id}/load`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        hydrateWires(data.wires);
        setActivePresetId(data.activePresetId);
      }
    } catch {
      // Silent
    }
    setLoading(false);
  };

  const deletePreset = async (id: string) => {
    try {
      await fetch(`${BASE}/config/presets/${id}`, { method: 'DELETE' });
      await fetchPresets();
    } catch {
      // Silent
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[9px] font-mono tracking-widest text-signal-data/30">WIRE PRESETS</div>
        <button
          onClick={() => setShowSave(!showSave)}
          className="text-[9px] font-mono text-signal-data/50 hover:text-signal-data/80 transition-colors"
        >
          {showSave ? 'CANCEL' : '+ SAVE CURRENT'}
        </button>
      </div>

      {/* Save form */}
      {showSave && (
        <div className="bg-rack-body/50 rounded-lg border border-signal-data/5 p-3 space-y-2">
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="Preset name (e.g. Client Work)"
            className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-xs font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
          />
          <input
            type="text"
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            placeholder="Description (optional)"
            className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-xs font-mono text-signal-data/55 focus:outline-none focus:border-signal-data/30"
          />
          <div className="flex items-center justify-between">
            <span className="text-[8px] font-mono text-signal-data/20">
              {wires.length} wire{wires.length !== 1 ? 's' : ''} will be saved
            </span>
            <button
              onClick={savePreset}
              disabled={!newName.trim() || loading}
              className="px-3 py-1 text-[10px] font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded border border-signal-data/20 hover:bg-signal-data/20 disabled:opacity-40"
            >
              SAVE PRESET
            </button>
          </div>
        </div>
      )}

      {/* Preset list */}
      {presets.length === 0 ? (
        <div className="text-[10px] font-mono text-signal-data/15 py-2">
          No presets saved. Wire your machines and save a configuration.
        </div>
      ) : (
        <div className="space-y-1.5">
          {presets.map(preset => {
            const isActive = preset.id === activePresetId;
            return (
              <div
                key={preset.id}
                className={`rounded-lg border p-3 transition-colors ${
                  isActive
                    ? 'bg-signal-data/5 border-signal-data/20'
                    : 'bg-rack-body/50 border-signal-data/5 hover:border-signal-data/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-signal-data/65">
                        {preset.name}
                      </span>
                      {isActive && (
                        <span className="text-[7px] font-mono text-signal-data/80 bg-signal-data/10 rounded px-1.5 py-0.5">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    {preset.description && (
                      <div className="text-[9px] font-mono text-signal-data/30 mt-0.5">{preset.description}</div>
                    )}
                    <div className="text-[8px] font-mono text-signal-data/15 mt-1">
                      {preset.wires.length} wire{preset.wires.length !== 1 ? 's' : ''} · {new Date(preset.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex gap-1 shrink-0">
                    {!isActive && (
                      <button
                        onClick={() => loadPreset(preset.id)}
                        disabled={loading}
                        className="px-2 py-1 text-[8px] font-mono text-signal-data/60 border border-signal-data/15 rounded hover:bg-signal-data/10 disabled:opacity-40"
                      >
                        LOAD
                      </button>
                    )}
                    <button
                      onClick={() => deletePreset(preset.id)}
                      className="px-2 py-1 text-[8px] font-mono text-signal-error/40 border border-signal-error/10 rounded hover:bg-signal-error/10"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
