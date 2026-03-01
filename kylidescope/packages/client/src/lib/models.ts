import type { InferenceModelDefinition } from '@/types/machine';

export const INFERENCE_MODELS: InferenceModelDefinition[] = [
  // === API Models ===
  {
    id: 'claude-opus',
    name: 'Claude Opus 4.6',
    provider: 'api',
    category: 'llm',
    description: 'Anthropic — most capable, extended thinking, tool use',
    endpoint: 'https://api.anthropic.com/v1',
    modelId: 'claude-opus-4-6',
    contextWindow: '200K',
    costTier: 'high',
    rackUnits: 2,
    inputs: [
      { label: 'PROMPT', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CONTEXT', direction: 'input', signalType: 'data', position: { row: 1, col: 0 } },
      { label: 'TOOLS', direction: 'input', signalType: 'control', position: { row: 2, col: 0 } },
    ],
    outputs: [
      { label: 'RESPONSE', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
      { label: 'TRACE', direction: 'output', signalType: 'trigger', position: { row: 1, col: 1 } },
    ],
  },
  {
    id: 'claude-sonnet',
    name: 'Claude Sonnet 4.6',
    provider: 'api',
    category: 'llm',
    description: 'Anthropic — fast, balanced cost/performance',
    endpoint: 'https://api.anthropic.com/v1',
    modelId: 'claude-sonnet-4-6',
    contextWindow: '200K',
    costTier: 'medium',
    rackUnits: 2,
    inputs: [
      { label: 'PROMPT', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CONTEXT', direction: 'input', signalType: 'data', position: { row: 1, col: 0 } },
    ],
    outputs: [
      { label: 'RESPONSE', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'api',
    category: 'llm',
    description: 'OpenAI — multimodal, fast, vision capable',
    endpoint: 'https://api.openai.com/v1',
    modelId: 'gpt-4o',
    contextWindow: '128K',
    costTier: 'medium',
    rackUnits: 2,
    inputs: [
      { label: 'PROMPT', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'IMAGE', direction: 'input', signalType: 'data', position: { row: 1, col: 0 } },
    ],
    outputs: [
      { label: 'RESPONSE', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
  },

  // === Local Models ===
  {
    id: 'qwen3-coder',
    name: 'Qwen3-Coder:32B',
    provider: 'local',
    category: 'code',
    description: 'Local — LM Studio on KYL Dev Node, tool-calling capable',
    endpoint: 'mini1.kyl-solutions.ts.net:1234',
    modelId: 'qwen3-coder-32b-q4km',
    contextWindow: '100K',
    costTier: 'free',
    rackUnits: 2,
    inputs: [
      { label: 'PROMPT', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'CODE', direction: 'input', signalType: 'data', position: { row: 1, col: 0 } },
      { label: 'TOOLS', direction: 'input', signalType: 'control', position: { row: 2, col: 0 } },
    ],
    outputs: [
      { label: 'RESPONSE', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
      { label: 'DIFF', direction: 'output', signalType: 'data', position: { row: 1, col: 1 } },
    ],
  },
  {
    id: 'qwen-vl',
    name: 'Qwen2.5-VL:32B',
    provider: 'local',
    category: 'vision',
    description: 'Local — KYL Creative Node, vision-language, brief analysis',
    endpoint: 'mini2.kyl-solutions.ts.net:8000',
    modelId: 'qwen2.5-vl-32b-q4km',
    contextWindow: '32K',
    costTier: 'free',
    rackUnits: 2,
    inputs: [
      { label: 'BRIEF', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'IMAGE', direction: 'input', signalType: 'data', position: { row: 1, col: 0 } },
    ],
    outputs: [
      { label: 'MANIFEST', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
      { label: 'COPY', direction: 'output', signalType: 'data', position: { row: 1, col: 1 } },
    ],
  },
  {
    id: 'flux-schnell',
    name: 'FLUX.1 Schnell',
    provider: 'local',
    category: 'image',
    description: 'Local — MFLUX on KYL Creative Node, 4-step fast generation',
    endpoint: 'mini2.kyl-solutions.ts.net:8000',
    contextWindow: '—',
    costTier: 'free',
    rackUnits: 2,
    inputs: [
      { label: 'PROMPT', direction: 'input', signalType: 'data', position: { row: 0, col: 0 } },
      { label: 'LORA', direction: 'input', signalType: 'control', position: { row: 1, col: 0 } },
    ],
    outputs: [
      { label: 'IMAGE', direction: 'output', signalType: 'data', position: { row: 0, col: 1 } },
    ],
  },
];

export function getModel(id: string): InferenceModelDefinition | undefined {
  return INFERENCE_MODELS.find(m => m.id === id);
}
