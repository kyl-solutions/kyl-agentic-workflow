import { usePipelineStore } from '@/store/pipeline';
import { SIGNAL_COLORS } from '@/lib/colors';

export function StatusBar() {
  const { lastResult, error, highlightedNodeId, highlightTraceNode } = usePipelineStore();

  return (
    <div className="h-9 bg-[#0d0d1a] border-t border-white/10 flex items-center px-4 gap-3 shrink-0 overflow-x-auto">
      {error && (
        <span className="text-xs font-mono text-signal-error">{error}</span>
      )}

      {lastResult && !error && (
        <>
          <span className="text-xs font-mono text-white/40">TRACE:</span>
          {lastResult.trace.map((entry, i) => (
            <button
              key={i}
              onMouseEnter={() => highlightTraceNode(entry.id)}
              onMouseLeave={() => highlightTraceNode(null)}
              className={`px-2 py-0.5 text-[10px] font-mono rounded-full border transition-colors ${
                highlightedNodeId === entry.id
                  ? 'bg-white/10 border-white/30 text-white'
                  : 'border-white/10 text-white/50 hover:bg-white/5'
              }`}
              style={{
                borderColor: highlightedNodeId === entry.id
                  ? SIGNAL_COLORS[entry.role === 'control' ? 'control' : 'data']
                  : undefined,
              }}
            >
              {entry.id}
              {entry.op ? `:${entry.op}` : ''}
              {entry.after !== undefined ? ` → ${String(entry.after).slice(0, 20)}` : ''}
              {entry.note ? ` (${entry.note})` : ''}
            </button>
          ))}
          <div className="w-px h-4 bg-white/10" />
          <span className="text-xs font-mono text-signal-data">
            OUTPUT: {String(lastResult.output).slice(0, 50)}
          </span>
        </>
      )}

      {!lastResult && !error && (
        <span className="text-xs font-mono text-white/30">Ready — add modules and run</span>
      )}
    </div>
  );
}
