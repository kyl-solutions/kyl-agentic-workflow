import type { RackModule } from '@/types/rack';
import { getDefinition } from '@/lib/registry';
import { Jack } from '@/components/cables/Jack';

interface Props {
  module: RackModule;
}

export function RackModuleBack({ module }: Props) {
  const def = getDefinition(module.definitionType);
  if (!def) return null;

  const height = def.rackUnits * 60;

  return (
    <div
      className="module-panel-back relative overflow-hidden"
      style={{ height }}
    >
      {/* Top label strip */}
      <div className="h-6 flex items-center px-3 border-b border-green-900/30">
        <span className="text-[9px] font-mono tracking-wider text-green-300/60 uppercase">
          {module.label || def.name} — {module.id}
        </span>
      </div>

      {/* Jack grid */}
      <div className="flex-1 flex items-center px-4 py-2">
        {/* Inputs on the left */}
        <div className="flex flex-col gap-3 items-center">
          <span className="text-[8px] font-mono text-green-400/40 tracking-widest">IN</span>
          {module.inputs.map(port => (
            <Jack key={port.id} port={port} />
          ))}
        </div>

        {/* Spacer with traces */}
        <div className="flex-1 mx-4 border-t border-dashed border-green-900/20" />

        {/* Outputs on the right */}
        <div className="flex flex-col gap-3 items-center">
          <span className="text-[8px] font-mono text-green-400/40 tracking-widest">OUT</span>
          {module.outputs.map(port => (
            <Jack key={port.id} port={port} />
          ))}
        </div>
      </div>
    </div>
  );
}
