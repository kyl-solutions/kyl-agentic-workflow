import { useState } from 'react';
import type { MachineRole, MachineDefinition } from '@/types/machine';

interface Props {
  onClose: () => void;
  onAdd: (machine: MachineDefinition) => void;
}

export function AddMachineModal({ onClose, onAdd }: Props) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<MachineRole>('dev');
  const [hardware, setHardware] = useState('');
  const [ram, setRam] = useState('');
  const [description, setDescription] = useState('');

  const submit = () => {
    if (!name.trim()) return;
    const id = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    onAdd({
      id,
      name: name.trim(),
      role,
      description: description.trim() || `${name} machine`,
      hardware: hardware.trim() || 'Unknown',
      ram: ram.trim() || '—',
      status: 'standby' as const,
      resources: [],
      outputs: [
        { label: 'PROMPT', direction: 'output' as const, signalType: 'data' as const, position: { row: 0, col: 0 } },
        { label: 'CONTEXT', direction: 'output' as const, signalType: 'data' as const, position: { row: 1, col: 0 } },
      ],
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-[#0d0d1a] border border-white/10 rounded-lg w-[400px] p-5 space-y-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-xs font-mono font-bold text-white/60 tracking-widest">ADD MACHINE</div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-mono text-white/40 block mb-1">NAME</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Ollama Server"
              className="w-full bg-black/30 border border-white/10 rounded px-3 py-1.5 text-sm font-mono text-white/80 focus:outline-none focus:border-signal-data/30"
            />
          </div>

          <div>
            <label className="text-[10px] font-mono text-white/40 block mb-1">ROLE</label>
            <select
              value={role}
              onChange={e => setRole(e.target.value as MachineRole)}
              className="w-full bg-black/30 border border-white/10 rounded px-3 py-1.5 text-sm font-mono text-white/80 focus:outline-none"
            >
              <option value="dev">Dev Node</option>
              <option value="creative">Creative Node</option>
              <option value="ui">UI Host</option>
              <option value="client">Client</option>
            </select>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-[10px] font-mono text-white/40 block mb-1">HARDWARE</label>
              <input
                type="text"
                value={hardware}
                onChange={e => setHardware(e.target.value)}
                placeholder="e.g. Mac Mini M4 Pro"
                className="w-full bg-black/30 border border-white/10 rounded px-3 py-1.5 text-sm font-mono text-white/80 focus:outline-none focus:border-signal-data/30"
              />
            </div>
            <div className="w-24">
              <label className="text-[10px] font-mono text-white/40 block mb-1">RAM</label>
              <input
                type="text"
                value={ram}
                onChange={e => setRam(e.target.value)}
                placeholder="64 GB"
                className="w-full bg-black/30 border border-white/10 rounded px-3 py-1.5 text-sm font-mono text-white/80 focus:outline-none focus:border-signal-data/30"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-mono text-white/40 block mb-1">DESCRIPTION</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Brief description..."
              className="w-full bg-black/30 border border-white/10 rounded px-3 py-1.5 text-sm font-mono text-white/80 focus:outline-none focus:border-signal-data/30"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-mono text-white/40 border border-white/10 rounded hover:bg-white/5"
          >
            CANCEL
          </button>
          <button
            onClick={submit}
            disabled={!name.trim()}
            className="px-4 py-1.5 text-xs font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded border border-signal-data/20 hover:bg-signal-data/20 disabled:opacity-40"
          >
            ADD
          </button>
        </div>
      </div>
    </div>
  );
}
