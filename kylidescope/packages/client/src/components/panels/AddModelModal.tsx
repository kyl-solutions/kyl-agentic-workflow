import { useState } from 'react';
import type { ModelProvider, InferenceModelDefinition } from '@/types/machine';

interface Props {
  onClose: () => void;
  onAdd: (model: InferenceModelDefinition) => void;
}

export function AddModelModal({ onClose, onAdd }: Props) {
  const [name, setName] = useState('');
  const [provider, setProvider] = useState<ModelProvider>('local');
  const [category, setCategory] = useState<'llm' | 'vision' | 'image' | 'audio' | 'code'>('llm');
  const [endpoint, setEndpoint] = useState('');
  const [modelId, setModelId] = useState('');
  const [contextWindow, setContextWindow] = useState('');
  const [description, setDescription] = useState('');

  const submit = () => {
    if (!name.trim() || !endpoint.trim()) return;
    const id = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    onAdd({
      id,
      name: name.trim(),
      provider,
      category,
      description: description.trim() || `${name} model`,
      endpoint: endpoint.trim(),
      modelId: modelId.trim() || id,
      contextWindow: contextWindow.trim() || '—',
      costTier: provider === 'local' ? 'free' as const : 'medium' as const,
      rackUnits: 2 as const,
      inputs: [
        { label: 'PROMPT', direction: 'input' as const, signalType: 'data' as const, position: { row: 0, col: 0 } },
        { label: 'CONTEXT', direction: 'input' as const, signalType: 'data' as const, position: { row: 1, col: 0 } },
      ],
      outputs: [
        { label: 'RESPONSE', direction: 'output' as const, signalType: 'data' as const, position: { row: 0, col: 1 } },
      ],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-rack-panel border border-signal-data/10 rounded-lg w-[400px] p-5 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-xs font-mono font-bold text-signal-data/55 tracking-widest">ADD MODEL</div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-mono text-signal-data/40 block mb-1">NAME</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Llama 3.1 70B"
              className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-[10px] font-mono text-signal-data/40 block mb-1">PROVIDER</label>
              <select
                value={provider}
                onChange={e => setProvider(e.target.value as ModelProvider)}
                className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none"
              >
                <option value="local">Local</option>
                <option value="api">API</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="text-[10px] font-mono text-signal-data/40 block mb-1">CATEGORY</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as typeof category)}
                className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none"
              >
                <option value="llm">LLM</option>
                <option value="code">Code</option>
                <option value="vision">Vision</option>
                <option value="image">Image</option>
                <option value="audio">Audio</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono text-signal-data/40 block mb-1">ENDPOINT URL</label>
            <input
              type="text"
              value={endpoint}
              onChange={e => setEndpoint(e.target.value)}
              placeholder={provider === 'local' ? 'http://localhost:11434/v1' : 'https://api.openai.com/v1'}
              className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-[10px] font-mono text-signal-data/40 block mb-1">MODEL ID</label>
              <input
                type="text"
                value={modelId}
                onChange={e => setModelId(e.target.value)}
                placeholder="e.g. llama3.1:70b"
                className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
              />
            </div>
            <div className="w-24">
              <label className="text-[10px] font-mono text-signal-data/40 block mb-1">CTX</label>
              <input
                type="text"
                value={contextWindow}
                onChange={e => setContextWindow(e.target.value)}
                placeholder="128K"
                className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono text-signal-data/40 block mb-1">DESCRIPTION</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief description..."
              className="w-full bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-mono text-signal-data/40 border border-signal-data/10 rounded hover:bg-signal-data/5"
          >
            CANCEL
          </button>
          <button
            onClick={submit}
            disabled={!name.trim() || !endpoint.trim()}
            className="px-4 py-1.5 text-xs font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded border border-signal-data/20 hover:bg-signal-data/20 disabled:opacity-40"
          >
            ADD
          </button>
        </div>
      </div>
    </div>
  );
}
