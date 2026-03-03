import { useRef } from 'react';
import { Toolbar } from '@/components/layout/Toolbar';
import { StatusBar } from '@/components/layout/StatusBar';
import { MachinesPanel } from '@/components/panels/MachinesPanel';
import { Workspace } from '@/components/panels/Workspace';
import { ModelRack } from '@/components/rack/ModelRack';
import { ProcessorRack } from '@/components/rack/ProcessorRack';
import { InfraCableCanvas } from '@/components/cables/InfraCableCanvas';
import { ChainDisplay } from '@/components/layout/ChainDisplay';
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
  const { viewMode, cablesVisible, isFlipping } = useInfraStore();

  const isBack = viewMode === 'back';

  return (
    <div className="h-screen flex flex-col bg-rack-body text-white">
      <Toolbar />
      <div ref={mainRef} className="flex-1 flex overflow-hidden relative">
        {/* Left: Machines */}
        <div className="w-[240px] border-r border-white/[0.04] shrink-0">
          <MachinesPanel />
        </div>

        {/* Center: Workspace (front) / ProcessorRack (back) */}
        {isBack ? <ProcessorRack /> : <Workspace />}

        {/* Right: Model Rack */}
        <div className="w-[380px] border-l border-white/[0.04] shrink-0">
          <ModelRack />
        </div>

        {/* Global cable overlay — spans all three columns in back view */}
        {isBack && cablesVisible && (
          <InfraCableCanvas containerRef={mainRef} isFlipping={isFlipping} />
        )}
      </div>
      {isBack && <ChainDisplay />}
      <StatusBar />
    </div>
  );
}
