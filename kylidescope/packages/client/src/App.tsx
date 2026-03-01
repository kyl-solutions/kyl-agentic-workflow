import { useRef } from 'react';
import { Toolbar } from '@/components/layout/Toolbar';
import { StatusBar } from '@/components/layout/StatusBar';
import { MachinesPanel } from '@/components/panels/MachinesPanel';
import { Workspace } from '@/components/panels/Workspace';
import { ModelRack } from '@/components/rack/ModelRack';
import { InfraCableCanvas } from '@/components/cables/InfraCableCanvas';
import { useInfraStore } from '@/store/infrastructure';
import { usePipelineSync } from '@/hooks/usePipelineSync';
import { useWireSync } from '@/hooks/useWireSync';
import { useHealthPoll } from '@/hooks/useHealthPoll';
import '@/styles/rack-textures.css';

export function App() {
  usePipelineSync();
  useWireSync();
  useHealthPoll();
  const mainRef = useRef<HTMLDivElement>(null);
  const { viewMode, cablesVisible } = useInfraStore();

  return (
    <div className="h-screen flex flex-col bg-rack-body text-white">
      <Toolbar />
      <div ref={mainRef} className="flex-1 flex overflow-hidden relative">
        {/* Left: Machines (My Mac, KYL Dev, Client) */}
        <div className="w-[240px] border-r border-white/5 shrink-0">
          <MachinesPanel />
        </div>

        {/* Center-Left: Workspace (Chat + Terminal + Pipeline) */}
        <Workspace />

        {/* Center-Right: Model Rack (API + Local inference) */}
        <div className="w-[380px] border-l border-white/5 shrink-0">
          <ModelRack />
        </div>

        {/* Global cable overlay — spans across machines and models when in back view */}
        {viewMode === 'back' && cablesVisible && (
          <InfraCableCanvas containerRef={mainRef} />
        )}
      </div>
      <StatusBar />
    </div>
  );
}
