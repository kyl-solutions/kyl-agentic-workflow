/**
 * Wire presets — predefined processor chains for common workflows.
 * Each preset specifies which processors are active; the rest are bypassed.
 * Applied via autoWireChain after toggling processor states.
 */

export interface WirePreset {
  id: string;
  name: string;
  shortcut: string;       // Keyboard shortcut label
  description: string;
  color: string;           // Accent color for the selector
  /** Processor IDs to enable. Everything else is disabled. */
  processorIds: string[];
  /** Estimated total token cost */
  tokenEstimate: number;
}

export const WIRE_PRESETS: WirePreset[] = [
  {
    id: 'chat',
    name: 'CHAT',
    shortcut: '1',
    description: 'Pure conversation — no tools, no file access',
    color: '#88F0B8',
    processorIds: [
      'ctx-identity',
      'agent-chat',
    ],
    tokenEstimate: 150,
  },
  {
    id: 'fast',
    name: 'FAST',
    shortcut: '2',
    description: 'Quick coding — minimal context, core tools',
    color: '#FFD93D',
    processorIds: [
      'guard-safety',
      'ctx-identity',
      'skills-read',
      'skills-write',
      'skills-exec',
      'agent-coder',
    ],
    tokenEstimate: 590,
  },
  {
    id: 'build',
    name: 'BUILD',
    shortcut: '3',
    description: 'Full coding agent — all context, all tools, MCP, memory',
    color: '#66E0A0',
    processorIds: [
      'guard-safety',
      'guard-scope',
      'ctx-identity',
      'ctx-architecture',
      'ctx-git',
      'ctx-claude-md',
      'skills-read',
      'skills-write',
      'skills-exec',
      'skills-mcp',
      'agent-coder',
      'mem-sessions',
    ],
    tokenEstimate: 1810,
  },
  {
    id: 'maintenance',
    name: 'MAINT',
    shortcut: '4',
    description: 'Review & maintenance — read-only tools, git focus',
    color: '#FF6B6B',
    processorIds: [
      'guard-safety',
      'ctx-identity',
      'ctx-git',
      'ctx-architecture',
      'skills-read',
      'skills-exec',
      'agent-reviewer',
    ],
    tokenEstimate: 890,
  },
  {
    id: 'plan',
    name: 'PLAN',
    shortcut: '5',
    description: 'Architecture planning — heavy context, read-only, session memory',
    color: '#A78BFA',
    processorIds: [
      'guard-safety',
      'ctx-identity',
      'ctx-architecture',
      'ctx-claude-md',
      'ctx-projects',
      'ctx-git',
      'skills-read',
      'mem-sessions',
      'agent-reviewer',
    ],
    tokenEstimate: 1360,
  },
];

export function getPreset(id: string): WirePreset | undefined {
  return WIRE_PRESETS.find(p => p.id === id);
}
