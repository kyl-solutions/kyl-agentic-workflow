import { useInfraStore } from '@/store/infrastructure';
import { WIRE_PRESETS } from '@/lib/presets';

/**
 * Bottom bar for back view:
 *  - Left: preset selector buttons (Chat / Fast / Build / Maint / Plan)
 *  - Right: live chain text display
 */
export function ChainDisplay() {
  const { machines, models, processors, wires, activePresetId, applyPreset } = useInfraStore();

  // ── Walk chains for live text ──────────────────────────────────────────────
  const chains: Array<{
    machineName: string;
    steps: string[];
    modelName: string | null;
    tokens: number;
  }> = [];

  for (const machine of machines) {
    const firstWire = wires.find(w => w.fromPortId === `${machine.id}:output:PROMPT`);
    if (!firstWire) continue;

    const steps: string[] = [];
    let tokens = 0;
    let currentPortId = firstWire.toPortId;
    let modelName: string | null = null;
    const visited = new Set<string>();

    for (let i = 0; i < 25; i++) {
      const ownerId = currentPortId.split(':')[0];
      if (visited.has(ownerId)) break;
      visited.add(ownerId);

      const model = models.find(m => m.id === ownerId);
      if (model) { modelName = model.name; break; }

      const proc = processors.find(p => p.id === ownerId);
      if (proc) {
        const active = proc.enabled && !proc.bypassed;
        steps.push(active ? proc.name : `[${proc.name}]`);
        if (active) tokens += proc.tokenEstimate;
        const nextWire = wires.find(w => w.fromPortId === `${ownerId}:output:PROMPT`);
        if (!nextWire) break;
        currentPortId = nextWire.toPortId;
        continue;
      }
      break;
    }
    chains.push({ machineName: machine.name, steps, modelName, tokens });
  }

  return (
    <div className="bg-[#050C0A] border-t border-white/[0.04] flex items-center gap-4 px-4 py-1.5 shrink-0">
      {/* ── Preset buttons ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-[7px] font-mono text-signal-data/20 tracking-widest mr-1">PRESET</span>
        {WIRE_PRESETS.map(preset => {
          const isActive = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className={`px-2 py-0.5 text-[8px] font-mono font-bold tracking-wider rounded transition-all ${
                isActive
                  ? 'border'
                  : 'border border-transparent hover:border-signal-data/10 text-signal-data/30 hover:text-signal-data/50'
              }`}
              style={isActive ? {
                borderColor: preset.color + '40',
                backgroundColor: preset.color + '10',
                color: preset.color,
                boxShadow: `0 0 8px ${preset.color}15`,
              } : undefined}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      <div className="w-px h-4 bg-signal-data/10 shrink-0" />

      {/* ── Chain text ───────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 overflow-hidden">
        {chains.length === 0 ? (
          <span className="text-[8px] font-mono text-signal-data/15 tracking-wider">
            {wires.length > 0
              ? `${wires.length} wires — no complete chain`
              : 'Select a preset or wire manually'}
          </span>
        ) : (
          <div className="flex flex-col gap-0">
            {chains.map((chain, i) => (
              <div key={i} className="flex items-center text-[7px] font-mono leading-tight overflow-hidden">
                <span className="text-signal-data/50 font-bold shrink-0">{chain.machineName}</span>
                {chain.steps.map((step, j) => (
                  <span key={j} className="flex items-center shrink-0">
                    <span className="text-signal-data/15 mx-0.5">→</span>
                    <span className={step.startsWith('[') ? 'text-signal-data/10 line-through' : 'text-signal-data/35'}>
                      {step}
                    </span>
                  </span>
                ))}
                {chain.modelName && (
                  <span className="flex items-center shrink-0">
                    <span className="text-signal-data/15 mx-0.5">→</span>
                    <span className="text-signal-data/60 font-bold">{chain.modelName}</span>
                  </span>
                )}
                <span className="text-signal-data/15 ml-1.5 shrink-0">~{chain.tokens}t</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
