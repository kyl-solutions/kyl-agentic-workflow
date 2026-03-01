import type { RackModule as RackModuleType } from '@/types/rack';
import { useRackStore } from '@/store/rack';
import { usePipelineStore } from '@/store/pipeline';
import { RackModuleFront } from './RackModuleFront';
import { RackModuleBack } from './RackModuleBack';

interface Props {
  module: RackModuleType;
}

export function RackModule({ module }: Props) {
  const { view, selectedModuleId, selectModule } = useRackStore();
  const highlightedNodeId = usePipelineStore(s => s.highlightedNodeId);

  const isSelected = selectedModuleId === module.id;
  const isHighlighted = highlightedNodeId === module.id;

  return (
    <div
      onClick={() => selectModule(module.id)}
      className={`relative cursor-pointer transition-all ${
        isSelected ? 'ring-1 ring-signal-trigger/50' : ''
      }`}
      data-module-id={module.id}
    >
      {view === 'front' ? (
        <RackModuleFront module={module} isHighlighted={isHighlighted} />
      ) : (
        <RackModuleBack module={module} />
      )}
    </div>
  );
}
