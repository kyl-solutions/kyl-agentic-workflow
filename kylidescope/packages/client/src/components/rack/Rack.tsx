import { useRef, useCallback } from 'react';
import { useRackStore } from '@/store/rack';
import { RackRail } from './RackRail';
import { RackModule } from './RackModule';
import { CableCanvas } from '@/components/cables/CableCanvas';

export function Rack() {
  const { modules, view, cablesVisible } = useRackStore();
  const rackRef = useRef<HTMLDivElement>(null);

  const totalHeight = Math.max(
    400,
    modules.reduce((h, m) => {
      // Each module is rackUnits * 60px, but we need the definition
      // For simplicity, default to 120px per module (2U)
      return h + 120;
    }, 0) + 40
  );

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const moduleType = e.dataTransfer.getData('module-type');
    if (moduleType) {
      useRackStore.getState().addModule(moduleType);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  return (
    <div
      ref={rackRef}
      className="flex-1 overflow-y-auto relative"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onClick={(e) => {
        // Deselect if clicking empty rack area
        if (e.target === e.currentTarget || (e.target as HTMLElement).closest('[data-module-id]') === null) {
          useRackStore.getState().selectModule(null);
          useRackStore.getState().cancelConnection();
        }
      }}
    >
      <div className="flex min-h-full">
        {/* Left rail */}
        <RackRail height={totalHeight} side="left" />

        {/* Rack body */}
        <div
          className="flex-1 rack-body-texture relative"
          style={{ minHeight: totalHeight }}
        >
          {/* Modules stacked vertically */}
          <div className="flex flex-col gap-px p-1">
            {modules.map(mod => (
              <RackModule key={mod.id} module={mod} />
            ))}
          </div>

          {/* Empty state */}
          {modules.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-white/20 text-sm font-mono mb-2">EMPTY RACK</div>
                <div className="text-white/10 text-xs font-mono">
                  Drag modules from the library to add them
                </div>
              </div>
            </div>
          )}

          {/* Cable overlay (back view only) */}
          {view === 'back' && cablesVisible && (
            <CableCanvas rackRef={rackRef} />
          )}
        </div>

        {/* Right rail */}
        <RackRail height={totalHeight} side="right" />
      </div>
    </div>
  );
}
