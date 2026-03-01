import { useRef, useState } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { InfraJack } from '@/components/cables/InfraJack';
import { LED } from '@/components/ui/LED';
import { RackRail } from './RackRail';
import { AddModelModal } from '@/components/panels/AddModelModal';
import { addCustomModel } from '@/lib/api';
import type { ModelInstance } from '@/types/machine';

const PROVIDER_COLORS = { api: '#a855f7', local: '#22c55e' };
const CATEGORY_ICONS: Record<string, string> = {
  llm: 'LM',
  vision: 'VL',
  image: 'IX',
  audio: 'AU',
  code: 'CD',
};

function ModelModuleFront({ model }: { model: ModelInstance }) {
  const { selectedModelId, selectModel, toggleModelEnabled } = useInfraStore();
  const isSelected = selectedModelId === model.id;
  const providerColor = PROVIDER_COLORS[model.provider];

  return (
    <div
      onClick={() => selectModel(model.id)}
      className={`module-panel-front transition-all cursor-pointer ${isSelected ? 'ring-1 ring-signal-trigger/50' : ''}`}
      style={{ height: model.rackUnits * 60 }}
    >
      {/* Header strip */}
      <div className="h-7 flex items-center px-3 gap-2 border-b border-white/5">
        <LED color={model.enabled ? providerColor : '#555'} on={model.enabled} size={6} />
        <span className="text-[10px] font-mono font-bold tracking-wider text-white/80 truncate">
          {model.name}
        </span>
        <span
          className="text-[8px] font-mono px-1.5 py-0.5 rounded ml-auto shrink-0"
          style={{ backgroundColor: providerColor + '15', color: providerColor }}
        >
          {model.provider.toUpperCase()}
        </span>
      </div>

      {/* Body */}
      <div className="flex items-center px-3 py-2 gap-3">
        {/* Icon */}
        <div
          className="w-8 h-8 rounded flex items-center justify-center text-[10px] font-mono font-bold shrink-0"
          style={{
            backgroundColor: providerColor + '10',
            color: providerColor,
            border: `1px solid ${providerColor}25`,
          }}
        >
          {CATEGORY_ICONS[model.category] || 'AI'}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="text-[9px] font-mono text-white/40 truncate">{model.description}</div>
          <div className="flex items-center gap-3 mt-1">
            {model.contextWindow && (
              <span className="text-[8px] font-mono text-white/25">CTX: {model.contextWindow}</span>
            )}
            {model.costTier && (
              <span className={`text-[8px] font-mono ${
                model.costTier === 'free' ? 'text-signal-data/50' :
                model.costTier === 'high' ? 'text-signal-error/50' : 'text-signal-control/50'
              }`}>
                {model.costTier === 'free' ? 'LOCAL' : `$${'$'.repeat({ low: 1, medium: 2, high: 3 }[model.costTier] || 1)}`}
              </span>
            )}
          </div>
        </div>

        {/* Enable toggle */}
        <button
          onClick={e => { e.stopPropagation(); toggleModelEnabled(model.id); }}
          className={`text-[8px] font-mono px-2 py-1 rounded border transition-colors ${
            model.enabled
              ? 'border-signal-data/20 text-signal-data/60 bg-signal-data/5'
              : 'border-white/10 text-white/30 bg-white/5'
          }`}
        >
          {model.enabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}

function ModelModuleBack({ model }: { model: ModelInstance }) {
  const { selectedModelId, selectModel } = useInfraStore();
  const isSelected = selectedModelId === model.id;

  return (
    <div
      onClick={() => selectModel(model.id)}
      className={`module-panel-back transition-all cursor-pointer ${isSelected ? 'ring-1 ring-signal-trigger/50' : ''}`}
      style={{ height: model.rackUnits * 60 }}
    >
      {/* Label */}
      <div className="h-6 flex items-center px-3 border-b border-green-900/30">
        <span className="text-[9px] font-mono tracking-wider text-green-300/60 uppercase truncate">
          {model.name} — {model.id}
        </span>
      </div>

      {/* Jacks */}
      <div className="flex items-center px-4 py-2">
        <div className="flex flex-col gap-2">
          <span className="text-[7px] font-mono text-green-400/30 tracking-widest">IN</span>
          {model.inputPorts.map(p => (
            <InfraJack key={p.id} port={p} />
          ))}
        </div>
        <div className="flex-1 mx-3 border-t border-dashed border-green-900/20" />
        <div className="flex flex-col gap-2">
          <span className="text-[7px] font-mono text-green-400/30 tracking-widest">OUT</span>
          {model.outputPorts.map(p => (
            <InfraJack key={p.id} port={p} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ModelRack() {
  const { models, viewMode, addModel } = useInfraStore();
  const rackRef = useRef<HTMLDivElement>(null);
  const [showAdd, setShowAdd] = useState(false);

  const apiModels = models.filter(m => m.provider === 'api');
  const localModels = models.filter(m => m.provider === 'local');
  const totalHeight = Math.max(400, models.length * 120 + 80);

  return (
    <div ref={rackRef} className="flex-1 overflow-y-auto relative">
      {showAdd && (
        <AddModelModal
          onClose={() => setShowAdd(false)}
          onAdd={(def) => {
            addModel(def);
            addCustomModel(def).catch(() => {});
          }}
        />
      )}
      <div className="flex min-h-full">
        <RackRail height={totalHeight} side="left" />

        <div className="flex-1 rack-body-texture relative" style={{ minHeight: totalHeight }}>
          <div className="flex flex-col gap-px p-1">
            {/* API Section */}
            <div className="px-2 py-1.5 flex items-center">
              <span className="text-[8px] font-mono tracking-widest text-white/20 flex-1">
                API SUBSCRIPTIONS
              </span>
              <button
                onClick={() => setShowAdd(true)}
                className="text-[10px] font-mono text-signal-data/50 hover:text-signal-data/80 transition-colors px-1"
                title="Add model"
              >
                +
              </button>
            </div>
            {apiModels.map(m => (
              viewMode === 'front'
                ? <ModelModuleFront key={m.id} model={m} />
                : <ModelModuleBack key={m.id} model={m} />
            ))}

            {/* Divider */}
            <div className="my-2 mx-3 border-t border-white/5" />

            {/* Local Section */}
            <div className="px-2 py-1.5">
              <span className="text-[8px] font-mono tracking-widest text-white/20">
                LOCAL INFERENCE
              </span>
            </div>
            {localModels.map(m => (
              viewMode === 'front'
                ? <ModelModuleFront key={m.id} model={m} />
                : <ModelModuleBack key={m.id} model={m} />
            ))}
          </div>

        </div>

        <RackRail height={totalHeight} side="right" />
      </div>
    </div>
  );
}
