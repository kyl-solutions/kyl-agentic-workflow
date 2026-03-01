import type { MachineDefinition } from '@/types/machine';

export const MACHINES: MachineDefinition[] = [
  {
    id: 'my-mac',
    name: 'KYL UI Host',
    role: 'ui',
    description: 'Current machine running KYLIDESCOPE — orchestrator and UI',
    hardware: 'Mac Mini M4 Pro',
    ram: '32 GB',
    status: 'online',
    resources: [
      { label: 'KYL Knowledge', path: '~/Developer/kyl-solutions/KYL-Knowledge', type: 'vault' },
      { label: 'Projects', path: '~/Developer/kyl-solutions', type: 'folder' },
      { label: 'Obsidian Vault', path: '~/Developer/kyl-solutions/KYL-Knowledge', type: 'vault' },
      { label: 'CLAUDE.md', path: '~/.claude/CLAUDE.md', type: 'file' },
      { label: 'Drive Context', path: '~/.claude/drive-workflow-context.md', type: 'file' },
    ],
    outputs: [
      { label: 'PROMPT', direction: 'output', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CONTEXT', direction: 'output', signalType: 'data', position: { row: 1, col: 0 } },
      { label: 'CTRL', direction: 'output', signalType: 'control', position: { row: 2, col: 0 } },
    ],
  },
  {
    id: 'kyl-dev',
    name: 'KYL Dev Node',
    role: 'dev',
    description: 'Coding inference — Qwen3-Coder:32B via LM Studio, Aider agent',
    hardware: 'Mac Mini M4 Pro',
    ram: '64 GB',
    status: 'standby',
    resources: [
      { label: 'LM Studio', path: 'mini1.kyl-solutions.ts.net:1234', type: 'url' },
      { label: 'Aider Config', path: '~/.aider.conf.yml', type: 'file' },
    ],
    outputs: [
      { label: 'PROMPT', direction: 'output', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CODE', direction: 'output', signalType: 'data', position: { row: 1, col: 0 } },
      { label: 'GIT', direction: 'output', signalType: 'trigger', position: { row: 2, col: 0 } },
    ],
  },
  {
    id: 'kyl-creative',
    name: 'KYL Creative Node',
    role: 'creative',
    description: 'Client-facing gen AI — Qwen2.5-VL + FLUX.1 Schnell + LoRAs',
    hardware: 'Mac Mini M4 Pro',
    ram: '64 GB',
    status: 'standby',
    resources: [
      { label: 'FastAPI', path: 'mini2.kyl-solutions.ts.net:8000', type: 'url' },
      { label: 'LoRA Registry', path: '/opt/kyl-creative/loras', type: 'folder' },
    ],
    outputs: [
      { label: 'BRIEF', direction: 'output', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'IMAGE', direction: 'output', signalType: 'data', position: { row: 1, col: 0 } },
    ],
  },
  {
    id: 'client-oddnumber',
    name: 'Odd Number / Levitate',
    role: 'client',
    description: 'Client brain — Odd Number creative agency, Levitate platform',
    hardware: 'Cloud / Remote',
    ram: '—',
    status: 'online',
    resources: [
      { label: 'Levitate Repo', path: '~/Developer/kyl-solutions/levitate-odd-number', type: 'repo' },
      { label: 'Odd Number Aura', path: '~/Developer/kyl-solutions/odd-number-sales-demo', type: 'repo' },
      { label: 'Project Notes', path: '~/Developer/kyl-solutions/KYL-Knowledge', type: 'vault' },
    ],
    outputs: [
      { label: 'REQUEST', direction: 'output', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'ASSETS', direction: 'output', signalType: 'data', position: { row: 1, col: 0 } },
      { label: 'FEEDBACK', direction: 'output', signalType: 'control', position: { row: 2, col: 0 } },
    ],
  },
];

export function getMachine(id: string): MachineDefinition | undefined {
  return MACHINES.find(m => m.id === id);
}
