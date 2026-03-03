import { MODULE_REGISTRY } from '@/lib/registry';
import type { ModuleDefinition } from '@/types/rack';
import { SIGNAL_COLORS } from '@/lib/colors';

const CATEGORY_ORDER = ['control', 'compute', 'io', 'utility'] as const;
const CATEGORY_LABELS: Record<string, string> = {
  control: 'CONTROL',
  compute: 'COMPUTE',
  io: 'I/O',
  utility: 'UTILITY',
};

function LibraryItem({ def }: { def: ModuleDefinition }) {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('module-type', def.type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const categoryColor = def.category === 'control'
    ? SIGNAL_COLORS.control
    : SIGNAL_COLORS.data;

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="group cursor-grab active:cursor-grabbing rounded-md transition-all hover:bg-signal-data/5 p-2"
    >
      <div className="flex items-center gap-2">
        <div
          className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-mono font-bold shrink-0"
          style={{
            backgroundColor: `${categoryColor}15`,
            color: categoryColor,
            border: `1px solid ${categoryColor}30`,
          }}
        >
          {def.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-mono font-medium text-signal-data/70 truncate">
            {def.name}
          </div>
          <div className="text-[10px] text-signal-data/30 truncate">
            {def.description}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LibraryPanel() {
  const grouped = new Map<string, ModuleDefinition[]>();
  for (const def of MODULE_REGISTRY) {
    const list = grouped.get(def.category) || [];
    list.push(def);
    grouped.set(def.category, list);
  }

  return (
    <div className="h-full flex flex-col bg-rack-body">
      <div className="px-3 py-2 border-b border-signal-data/5">
        <span className="text-[10px] font-mono font-bold tracking-widest text-signal-data/45">
          MACHINES
        </span>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {CATEGORY_ORDER.map(cat => {
          const defs = grouped.get(cat);
          if (!defs) return null;
          return (
            <div key={cat} className="mb-4">
              <div className="text-[9px] font-mono tracking-widest text-signal-data/25 px-2 mb-1">
                {CATEGORY_LABELS[cat]}
              </div>
              {defs.map(def => (
                <LibraryItem key={def.type} def={def} />
              ))}
            </div>
          );
        })}
      </div>
      <div className="px-3 py-2 border-t border-signal-data/5">
        <div className="text-[9px] text-signal-data/20 font-mono text-center">
          Drag to rack to add
        </div>
      </div>
    </div>
  );
}
