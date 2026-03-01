import type { RackModule, ModuleDefinition } from '@/types/rack';
import { LED } from '@/components/ui/LED';
import { SIGNAL_COLORS } from '@/lib/colors';

interface Props {
  module: RackModule;
  definition: ModuleDefinition;
}

const OP_ICONS: Record<string, string> = {
  uppercase: 'Aa',
  reverse: '<>',
  increment: '+N',
};

export function ComputeModule({ module, definition }: Props) {
  return (
    <div className="flex items-center gap-4">
      {/* Operation display */}
      <div className="flex flex-col gap-1">
        <span className="text-[9px] font-mono text-white/40">OP</span>
        <div className="flex items-center gap-2">
          <LED color={SIGNAL_COLORS.data} on={!module.bypassed} size={6} />
          <span className="text-xs font-mono text-signal-data font-bold">
            {definition.type.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Params */}
      {module.params.by !== undefined && (
        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-mono text-white/40">BY</span>
          <span className="text-xs font-mono text-white/70 bg-black/20 px-2 py-0.5 rounded">
            {String(module.params.by)}
          </span>
        </div>
      )}

      <div className="flex-1" />

      {/* Icon badge */}
      <div className="w-8 h-8 rounded border border-signal-data/20 bg-signal-data/5 flex items-center justify-center">
        <span className="text-[10px] font-mono font-bold text-signal-data">
          {OP_ICONS[definition.type] || 'FN'}
        </span>
      </div>
    </div>
  );
}
