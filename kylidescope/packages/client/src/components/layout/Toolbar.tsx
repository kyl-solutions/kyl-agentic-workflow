import { useInfraStore } from '@/store/infrastructure';
import { usePipelineStore } from '@/store/pipeline';
import { useUIStore } from '@/store/ui';

export function Toolbar() {
  const { viewMode, setViewMode, isFlipping, cablesVisible, toggleCables, wires, machines, models, autoWireChain, clearAllWires } = useInfraStore();
  const { isRunning, run } = usePipelineStore();
  const { pipelineInput, setPipelineInput } = useUIStore();

  return (
    <div className="h-11 bg-[#050C0A] border-b border-white/[0.04] flex items-center px-4 gap-3 shrink-0">
      <span
        className="font-mono font-bold text-sm tracking-[0.3em] text-signal-data select-none"
        style={{ textShadow: '0 0 20px rgba(102, 224, 160, 0.3)' }}
      >
        KYLIDESCOPE
      </span>

      <div className="w-px h-5 bg-signal-data/10" />

      {/* View toggle */}
      <button
        onClick={() => setViewMode(viewMode === 'front' ? 'back' : 'front')}
        disabled={isFlipping}
        className={`px-3 py-1 text-xs font-mono rounded transition-colors ${
          viewMode === 'back'
            ? 'bg-signal-data/15 text-signal-data border border-signal-data/25'
            : 'bg-signal-data/5 text-signal-data/50 border border-signal-data/10 hover:bg-signal-data/10 hover:text-signal-data/70'
        } disabled:opacity-40 disabled:cursor-wait`}
      >
        {viewMode === 'front' ? 'FLIP TO BACK' : 'FLIP TO FRONT'}
      </button>

      <button
        onClick={toggleCables}
        className={`px-3 py-1 text-xs font-mono rounded transition-colors ${
          !cablesVisible
            ? 'bg-signal-trigger/15 text-signal-trigger border border-signal-trigger/25'
            : 'bg-signal-data/5 text-signal-data/50 border border-signal-data/10 hover:bg-signal-data/10 hover:text-signal-data/70'
        }`}
      >
        {cablesVisible ? 'HIDE CABLES' : 'SHOW CABLES'}
      </button>

      {viewMode === 'back' && (
        <>
          <button
            onClick={() => {
              const m = machines.find(x => x.status === 'online');
              const mdl = models.find(x => x.enabled);
              if (m && mdl) autoWireChain(m.id, mdl.id);
            }}
            className="px-3 py-1 text-xs font-mono rounded transition-colors bg-signal-data/5 text-signal-data/50 border border-signal-data/10 hover:bg-signal-data/15 hover:text-signal-data/70"
          >
            AUTO-WIRE
          </button>
          <button
            onClick={clearAllWires}
            className="px-3 py-1 text-xs font-mono rounded transition-colors bg-signal-error/5 text-signal-error/50 border border-signal-error/10 hover:bg-signal-error/15 hover:text-signal-error/70"
          >
            CLEAR
          </button>
        </>
      )}

      <div className="w-px h-5 bg-signal-data/10" />

      {/* Stats */}
      <div className="flex items-center gap-3 text-[10px] font-mono text-signal-data/30">
        <span>{machines.filter(m => m.status === 'online').length}/{machines.length} machines</span>
        <span>{models.filter(m => m.enabled).length}/{models.length} models</span>
        <span>{wires.length} wires</span>
      </div>

      <div className="flex-1" />

      {/* Run controls */}
      <div className="flex items-center gap-2">
        <label className="text-[10px] text-signal-data/30 font-mono">INPUT</label>
        <input
          type="text"
          value={pipelineInput}
          onChange={e => setPipelineInput(e.target.value)}
          className="bg-rack-surface border border-signal-data/10 rounded px-3 py-1 text-sm font-mono text-signal-data/80 w-40 focus:outline-none focus:border-signal-data/40 placeholder:text-signal-data/20"
        />
        <button
          onClick={() => run(pipelineInput)}
          disabled={isRunning}
          className={`px-4 py-1 text-xs font-mono font-bold rounded transition-colors ${
            isRunning
              ? 'bg-signal-data/10 text-signal-data/40 cursor-wait'
              : 'bg-signal-data/20 text-signal-data border border-signal-data/30 hover:bg-signal-data/30'
          }`}
        >
          {isRunning ? 'RUNNING...' : 'RUN'}
        </button>
      </div>
    </div>
  );
}
