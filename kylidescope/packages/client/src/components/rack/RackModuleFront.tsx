import type { RackModule } from '@/types/rack';
import { getDefinition } from '@/lib/registry';
import { LED } from '@/components/ui/LED';
import { ControlModule } from '@/components/modules/ControlModule';
import { ComputeModule } from '@/components/modules/ComputeModule';

interface Props {
  module: RackModule;
  isHighlighted: boolean;
}

export function RackModuleFront({ module, isHighlighted }: Props) {
  const def = getDefinition(module.definitionType);
  if (!def) return null;

  const height = def.rackUnits * 60;

  return (
    <div
      className="module-panel-front relative overflow-hidden"
      style={{ height }}
    >
      {/* Top chrome strip */}
      <div className="h-7 flex items-center px-3 gap-2 border-b border-signal-data/5">
        <LED
          color={module.bypassed ? '#FF6B6B' : '#66E0A0'}
          on={module.enabled}
          size={6}
        />
        <span className="text-[10px] font-mono font-bold tracking-wider text-signal-data/80 uppercase truncate">
          {module.label || def.name}
        </span>
        <span className="text-[9px] font-mono text-signal-data/25 ml-auto">
          {module.id}
        </span>
        {module.bypassed && (
          <span className="text-[9px] font-mono text-signal-error/80 px-1.5 py-0.5 rounded bg-signal-error/10">
            BYP
          </span>
        )}
      </div>

      {/* Module-specific content */}
      <div className="flex-1 px-3 py-2">
        {def.category === 'control' ? (
          <ControlModule module={module} />
        ) : (
          <ComputeModule module={module} definition={def} />
        )}
      </div>

      {/* Trace highlight glow */}
      {isHighlighted && (
        <div className="absolute inset-0 pointer-events-none border-2 border-signal-data rounded-sm animate-pulse" />
      )}
    </div>
  );
}
