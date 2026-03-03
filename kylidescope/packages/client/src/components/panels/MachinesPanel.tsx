import { useState } from 'react';
import { useInfraStore } from '@/store/infrastructure';
import { InfraJack } from '@/components/cables/InfraJack';
import { LED } from '@/components/ui/LED';
import { AddMachineModal } from './AddMachineModal';
import { addCustomMachine } from '@/lib/api';
import type { MachineInstance, MachineRole } from '@/types/machine';

const ROLE_COLORS: Record<MachineRole, string> = {
  ui: '#66E0A0',
  dev: '#3DFFA0',
  creative: '#88F0B8',
  client: '#4AE88F',
};

const ROLE_LABELS: Record<MachineRole, string> = {
  ui: 'UI HOST',
  dev: 'DEV NODE',
  creative: 'CREATIVE',
  client: 'CLIENT',
};

const STATUS_COLORS: Record<string, string> = {
  online: '#3DFFA0',
  offline: '#FF6B6B',
  standby: '#FFD93D',
};

const RESOURCE_ICONS: Record<string, string> = {
  folder: '/',
  file: '.',
  vault: '*',
  repo: '>',
  url: '~',
};

function MachineCard({ machine, isBack, flipIndex }: { machine: MachineInstance; isBack: boolean; flipIndex: number }) {
  const { selectedMachineId, selectMachine } = useInfraStore();
  const isSelected = selectedMachineId === machine.id;
  const color = ROLE_COLORS[machine.role];

  return (
    <div
      onClick={() => selectMachine(machine.id)}
      className={`rounded-lg overflow-hidden cursor-pointer transition-all ${
        isSelected ? 'ring-1' : ''
      }`}
      style={{
        borderColor: isSelected ? color + '60' : 'transparent',
        outline: isSelected ? `1px solid ${color}40` : undefined,
      }}
    >
      {/* Header — always visible, not flipped */}
      <div
        className="px-3 py-2 flex items-center gap-2"
        style={{ background: color + '08', borderBottom: `1px solid ${color}12` }}
      >
        <LED color={STATUS_COLORS[machine.status]} on size={5} />
        <span className="text-[10px] font-mono font-bold text-signal-data/80 truncate flex-1">
          {machine.name}
        </span>
        <span
          className="text-[8px] font-mono px-1.5 py-0.5 rounded"
          style={{ backgroundColor: color + '12', color: color }}
        >
          {ROLE_LABELS[machine.role]}
        </span>
      </div>

      {/* Body — 3D flip container */}
      <div className="rack-flip-container">
        <div
          className={`rack-flip-inner ${isBack ? 'flipped' : ''}`}
          style={{ transitionDelay: `${flipIndex * 60}ms` }}
        >
          {/* Front face */}
          <div className="rack-flip-front">
            <div className="px-3 py-2 bg-signal-data/[0.02]">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[9px] font-mono text-signal-data/30">{machine.hardware}</span>
                <span className="text-[9px] font-mono text-signal-data/15">·</span>
                <span className="text-[9px] font-mono text-signal-data/30">{machine.ram}</span>
              </div>
              <div className="space-y-1">
                {machine.resources.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-1.5 text-[9px] font-mono text-signal-data/35 hover:text-signal-data/55 transition-colors cursor-default"
                    title={r.path}
                  >
                    <span className="text-[8px] w-3 text-center text-signal-data/20">{RESOURCE_ICONS[r.type] || '·'}</span>
                    <span className="truncate">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Back face */}
          <div className="rack-flip-back" data-face="back">
            <div className="px-3 py-2 bg-signal-data/[0.02]">
              <div className="space-y-2">
                <span className="text-[8px] font-mono text-signal-data/20 tracking-widest">OUTPUTS</span>
                {machine.outputPorts.map(port => (
                  <InfraJack key={port.id} port={port} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MachinesPanel() {
  const { machines, viewMode, addMachine } = useInfraStore();
  const isBack = viewMode === 'back';
  const [showAdd, setShowAdd] = useState(false);

  // Group: first "my" machines, then clients
  const myMachines = machines.filter(m => m.role !== 'client');
  const clientMachines = machines.filter(m => m.role === 'client');

  return (
    <div className="h-full flex flex-col bg-rack-body">
      <div className="px-3 py-2 border-b border-white/[0.04] flex items-center">
        <span className="text-[10px] font-mono font-bold tracking-widest text-signal-data/45 flex-1">
          {isBack ? 'MACHINE I/O' : 'MACHINES'}
        </span>
        <button
          onClick={() => setShowAdd(true)}
          className="text-[10px] font-mono text-signal-data/50 hover:text-signal-data/80 transition-colors px-1"
          title="Add machine"
        >
          +
        </button>
      </div>

      {showAdd && (
        <AddMachineModal
          onClose={() => setShowAdd(false)}
          onAdd={(def) => {
            addMachine(def);
            addCustomMachine(def).catch(() => {});
          }}
        />
      )}

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
        {/* KYL Infrastructure */}
        <div>
          <div className="text-[8px] font-mono tracking-widest text-signal-data/20 px-1 mb-1.5">
            KYL INFRASTRUCTURE
          </div>
          <div className="space-y-2">
            {myMachines.map((m, i) => (
              <MachineCard key={m.id} machine={m} isBack={isBack} flipIndex={i} />
            ))}
          </div>
        </div>

        {/* Clients */}
        {clientMachines.length > 0 && (
          <div>
            <div className="text-[8px] font-mono tracking-widest text-signal-data/20 px-1 mb-1.5">
              CLIENT BRAINS
            </div>
            <div className="space-y-2">
              {clientMachines.map((m, i) => (
                <MachineCard key={m.id} machine={m} isBack={isBack} flipIndex={myMachines.length + i} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
