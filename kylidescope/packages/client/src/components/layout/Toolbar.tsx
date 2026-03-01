import { useInfraStore } from '@/store/infrastructure';
import { usePipelineStore } from '@/store/pipeline';
import { useUIStore } from '@/store/ui';

export function Toolbar() {
  const { viewMode, setViewMode, cablesVisible, toggleCables, wires, machines, models } = useInfraStore();
  const { isRunning, run } = usePipelineStore();
  const { pipelineInput, setPipelineInput } = useUIStore();

  return (
    <div className="h-11 bg-[#0d0d1a] border-b border-white/10 flex items-center px-4 gap-3 shrink-0">
      <span className="font-mono font-bold text-sm tracking-[0.3em] text-signal-data/90 select-none">
        KYLIDESCOPE
      </span>

      <div className="w-px h-5 bg-white/10" />

      {/* View toggle */}
      <button
        onClick={() => setViewMode(viewMode === 'front' ? 'back' : 'front')}
        className={`px-3 py-1 text-xs font-mono rounded transition-colors ${
          viewMode === 'back'
            ? 'bg-signal-control/20 text-signal-control border border-signal-control/30'
            : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
        }`}
      >
        {viewMode === 'front' ? 'FLIP TO BACK' : 'FLIP TO FRONT'}
      </button>

      <button
        onClick={toggleCables}
        className={`px-3 py-1 text-xs font-mono rounded transition-colors ${
          !cablesVisible
            ? 'bg-signal-trigger/20 text-signal-trigger border border-signal-trigger/30'
            : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
        }`}
      >
        {cablesVisible ? 'HIDE CABLES' : 'SHOW CABLES'}
      </button>

      <div className="w-px h-5 bg-white/10" />

      {/* Stats */}
      <div className="flex items-center gap-3 text-[10px] font-mono text-white/30">
        <span>{machines.filter(m => m.status === 'online').length}/{machines.length} machines</span>
        <span>{models.filter(m => m.enabled).length}/{models.length} models</span>
        <span>{wires.length} wires</span>
      </div>

      <div className="flex-1" />

      {/* Run controls */}
      <div className="flex items-center gap-2">
        <label className="text-[10px] text-white/30 font-mono">INPUT</label>
        <input
          type="text"
          value={pipelineInput}
          onChange={e => setPipelineInput(e.target.value)}
          className="bg-black/30 border border-white/10 rounded px-3 py-1 text-sm font-mono text-white/90 w-40 focus:outline-none focus:border-signal-data/50"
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
