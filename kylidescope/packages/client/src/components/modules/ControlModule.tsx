import type { RackModule } from '@/types/rack';
import { LED } from '@/components/ui/LED';

interface Props {
  module: RackModule;
}

export function ControlModule({ module }: Props) {
  const routeTo = module.params.routeTo as string | null;

  return (
    <div className="flex items-center gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-[9px] font-mono text-signal-data/40">ROUTE</span>
        <div className="flex items-center gap-2">
          <LED color="#4AE88F" on={!!routeTo} size={6} />
          <span className="text-xs font-mono text-signal-control">
            {routeTo || 'AUTO'}
          </span>
        </div>
      </div>
      <div className="flex-1" />
      <div className="flex flex-col items-center gap-1">
        <div className="w-8 h-8 rounded border border-signal-control/20 bg-signal-control/5 flex items-center justify-center">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M4 8h4m0 0l2-3m-2 3l2 3" stroke="#4AE88F" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className="text-[8px] font-mono text-signal-data/30">CTRL</span>
      </div>
    </div>
  );
}
