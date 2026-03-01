import type { ModuleDefinition } from '@/types/rack';

export const MODULE_REGISTRY: ModuleDefinition[] = [
  {
    type: 'control',
    category: 'control',
    name: 'Router',
    description: 'Control node — orchestrates signal routing between modules',
    rackUnits: 2,
    inputs: [
      { label: 'IN', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CTRL', direction: 'input', signalType: 'control', position: { row: 1, col: 0 } },
    ],
    outputs: [
      { label: 'OUT A', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
      { label: 'OUT B', direction: 'output', signalType: 'data', position: { row: 1, col: 1 } },
    ],
    defaultParams: { routeTo: null },
  },
  {
    type: 'uppercase',
    category: 'compute',
    name: 'Uppercase',
    description: 'Converts text input to uppercase',
    rackUnits: 2,
    inputs: [
      { label: 'IN', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
    ],
    outputs: [
      { label: 'OUT', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
    defaultParams: {},
  },
  {
    type: 'reverse',
    category: 'compute',
    name: 'Reverse',
    description: 'Reverses the input string',
    rackUnits: 2,
    inputs: [
      { label: 'IN', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
    ],
    outputs: [
      { label: 'OUT', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
    defaultParams: {},
  },
  {
    type: 'increment',
    category: 'compute',
    name: 'Increment',
    description: 'Adds a value to numeric input',
    rackUnits: 2,
    inputs: [
      { label: 'IN', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
    ],
    outputs: [
      { label: 'OUT', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
    defaultParams: { by: 1 },
  },
];

export function getDefinition(type: string): ModuleDefinition | undefined {
  return MODULE_REGISTRY.find(d => d.type === type);
}
