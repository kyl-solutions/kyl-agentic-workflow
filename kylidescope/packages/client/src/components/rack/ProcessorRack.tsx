import { useInfraStore } from '@/store/infrastructure';
import { InfraJack } from '@/components/cables/InfraJack';
import { LED } from '@/components/ui/LED';
import type { ProcessingModuleInstance, ProcessorCategory } from '@/types/processor';

const CATEGORY_ORDER: ProcessorCategory[] = ['guard', 'context', 'skills', 'agent', 'memory'];

const CATEGORY_LABELS: Record<ProcessorCategory, string> = {
  guard: 'GUARDS',
  context: 'CONTEXT',
  skills: 'SKILLS',
  agent: 'AGENTS',
  memory: 'MEMORY',
};

const CATEGORY_COLORS: Record<ProcessorCategory, string> = {
  guard: '#FF6B6B',
  context: '#66E0A0',
  skills: '#FFD93D',
  agent: '#88F0B8',
  memory: '#4AE88F',
};

function ProcessorModule({ proc, compact }: { proc: ProcessingModuleInstance; compact?: boolean }) {
  const {
    selectedProcessorId,
    selectProcessor,
    toggleProcessorEnabled,
    toggleProcessorBypassed,
  } = useInfraStore();

  const isSelected = selectedProcessorId === proc.id;
  const color = CATEGORY_COLORS[proc.category];
  const isActive = proc.enabled && !proc.bypassed;

  return (
    <div
      onClick={() => selectProcessor(proc.id)}
      className={`module-panel-back cursor-pointer transition-all rounded-sm ${
        isSelected ? 'ring-1 ring-signal-data/40' : ''
      }`}
    >
      {/* Header */}
      <div
        className="h-6 flex items-center px-2 gap-1.5"
        style={{ borderBottom: `1px solid ${color}15` }}
      >
        <LED color={isActive ? color : '#1A3D2C'} on={isActive} size={4} />
        <span className="text-[10px] leading-none">{proc.icon}</span>
        <span className="text-[8px] font-mono font-bold tracking-wider truncate flex-1"
          style={{ color: isActive ? color + 'cc' : color + '40' }}
        >
          {proc.name}
        </span>
        <span className="text-[6px] font-mono px-0.5 rounded"
          style={{ backgroundColor: color + '10', color: color + '60' }}
        >
          {proc.tokenEstimate}t
        </span>
      </div>

      {/* Body: jacks + controls */}
      <div className="flex items-center px-2 py-1 gap-2">
        {/* Input jacks */}
        <div className="flex flex-col gap-1">
          <span className="text-[6px] font-mono text-signal-data/20 tracking-widest">IN</span>
          {proc.inputPorts.map(p => (
            <InfraJack key={p.id} port={p} />
          ))}
        </div>

        {/* Center: controls */}
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          {!compact && (
            <div className="text-[7px] font-mono text-signal-data/20 truncate leading-tight">
              {proc.description}
            </div>
          )}
          <div className="flex items-center gap-1">
            <button
              onClick={e => { e.stopPropagation(); toggleProcessorEnabled(proc.id); }}
              className={`text-[6px] font-mono px-1 py-0.5 rounded border transition-colors ${
                proc.enabled
                  ? 'border-signal-data/15 text-signal-data/50 bg-signal-data/5'
                  : 'border-signal-data/5 text-signal-data/20 bg-transparent'
              }`}
            >
              {proc.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={e => { e.stopPropagation(); toggleProcessorBypassed(proc.id); }}
              className={`text-[6px] font-mono px-1 py-0.5 rounded border transition-colors ${
                proc.bypassed
                  ? 'border-signal-error/20 text-signal-error/50 bg-signal-error/5'
                  : 'border-signal-data/5 text-signal-data/20 bg-transparent'
              }`}
            >
              {proc.bypassed ? 'BYP' : 'ACT'}
            </button>
            {proc.enableTools && proc.enableTools.length > 0 && (
              <span className="text-[6px] font-mono text-signal-data/15">
                {proc.enableTools.length === 1 && proc.enableTools[0] === '__mcp_all__'
                  ? 'MCP*'
                  : `${proc.enableTools.length}t`}
              </span>
            )}
          </div>
        </div>

        {/* Output jacks */}
        <div className="flex flex-col gap-1">
          <span className="text-[6px] font-mono text-signal-data/20 tracking-widest">OUT</span>
          {proc.outputPorts.map(p => (
            <InfraJack key={p.id} port={p} />
          ))}
        </div>
      </div>
    </div>
  );
}

function CategoryColumn({ category, label, color, items }: {
  category: ProcessorCategory;
  label: string;
  color: string;
  items: ProcessingModuleInstance[];
}) {
  return (
    <div className="flex flex-col min-w-0">
      {/* Category header */}
      <div className="px-1.5 py-1.5 flex items-center gap-1.5 border-b border-white/[0.03]">
        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color + '60' }} />
        <span className="text-[7px] font-mono font-bold tracking-[0.15em]" style={{ color: color + '60' }}>
          {label}
        </span>
        <span className="text-[6px] font-mono text-signal-data/15 ml-auto">{items.length}</span>
      </div>

      {/* Modules */}
      <div className="flex flex-col gap-1 p-1.5">
        {items.map(proc => (
          <ProcessorModule key={proc.id} proc={proc} compact={items.length > 3} />
        ))}
      </div>
    </div>
  );
}

export function ProcessorRack() {
  const { processors } = useInfraStore();

  // Group processors by category
  const grouped = CATEGORY_ORDER.map(cat => ({
    category: cat,
    label: CATEGORY_LABELS[cat],
    color: CATEGORY_COLORS[cat],
    items: processors.filter(p => p.category === cat),
  })).filter(g => g.items.length > 0);

  // Token summary
  const activeTokens = processors
    .filter(p => p.enabled && !p.bypassed)
    .reduce((sum, p) => sum + p.tokenEstimate, 0);
  const wiredTokens = processors
    .filter(p => p.enabled && !p.bypassed && (p.inputPorts.some(pt => pt.connected) || p.outputPorts.some(pt => pt.connected)))
    .reduce((sum, p) => sum + p.tokenEstimate, 0);

  return (
    <div className="flex-1 h-full flex flex-col bg-rack-body overflow-hidden min-w-0">
      {/* Header */}
      <div className="px-3 py-1.5 border-b border-white/[0.04] flex items-center gap-3 shrink-0">
        <span className="text-[9px] font-mono font-bold tracking-widest text-signal-data/40 flex-1">
          PROCESSING MODULES
        </span>
        <span className="text-[7px] font-mono text-signal-data/20">
          {wiredTokens > 0 ? `~${wiredTokens}t wired` : `~${activeTokens}t avail`}
        </span>
      </div>

      {/* Category columns grid */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <div
          className="h-full grid gap-px"
          style={{
            gridTemplateColumns: grouped.map(g =>
              // Give more width to categories with more items
              g.items.length >= 4 ? '1.3fr' : g.items.length >= 3 ? '1.1fr' : '1fr'
            ).join(' '),
          }}
        >
          {grouped.map(group => (
            <CategoryColumn
              key={group.category}
              category={group.category}
              label={group.label}
              color={group.color}
              items={group.items}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
