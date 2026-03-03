/**
 * Built-in processing module definitions.
 *
 * These are the modules that ship with KYLIDESCOPE.
 * Each one contributes to the signal chain between machines and models.
 * The user wires them on the back panel to control what the model sees.
 *
 * Categories:
 *   context  — Injects project/environment context into the system prompt
 *   skills   — Adds tool definitions the model can call
 *   agent    — Wraps an agent persona (prompt + tools + rules)
 *   memory   — Session memory, knowledge retrieval
 *   guard    — Safety rails, constraints, rules
 */

export interface ProcessorDefinition {
  id: string;
  name: string;
  category: 'context' | 'skills' | 'agent' | 'memory' | 'guard';
  description: string;
  icon: string;

  // What this module contributes to the signal chain
  promptFragment?: string;
  promptFragmentPath?: string;
  enableTools?: string[];
  mcpServers?: Array<{ id: string; command: string; args?: string[]; env?: Record<string, string> }>;

  // Sizing
  tokenEstimate: number;
  weight: number;
  requiresAgenticLoop: boolean;

  // Rack
  rackUnits: 1 | 2 | 3;
  source: 'builtin' | 'user' | 'external';
}

// ─── Port templates for processors ──────────────────────────────────────────
// All processors have a standard IN/OUT PROMPT port for signal chaining.
// Some also have CONTROL ports for runtime configuration.

const STANDARD_INPUTS = [
  { label: 'PROMPT', direction: 'input' as const, signalType: 'data' as const, position: { row: 0, col: 0 } },
];

const STANDARD_OUTPUTS = [
  { label: 'PROMPT', direction: 'output' as const, signalType: 'data' as const, position: { row: 0, col: 0 } },
];

// ─── Built-in Modules ───────────────────────────────────────────────────────

export const BUILTIN_PROCESSORS: ProcessorDefinition[] = [

  // ── CONTEXT MODULES ─────────────────────────────────────────────────────

  {
    id: 'ctx-identity',
    name: 'Identity',
    category: 'context',
    description: 'Core KYLIDESCOPE identity, rules, and response format. Always wire this unless running raw.',
    icon: '🪪',
    promptFragment: `You are KYLIDESCOPE, an ambient AI development environment.

## Rules — Non-Negotiable
1. Say "I don't know" when you don't know. Never fabricate.
2. Proportional response — match effort to complexity.
3. Be direct. No filler.
4. Cite your sources.

## Response Format
- Markdown with code blocks (language-tagged)
- Keep responses focused and actionable
- Mobile users need concise responses`,
    tokenEstimate: 120,
    weight: 95,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'ctx-architecture',
    name: 'Architecture Map',
    category: 'context',
    description: 'Auto-generated map of KYLIDESCOPE monorepo structure. Lets the model navigate without exploring.',
    icon: '🗺️',
    // promptFragment is generated at runtime by reading the filesystem
    promptFragmentPath: '__dynamic:architecture-map',
    tokenEstimate: 400,
    weight: 70,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'ctx-git',
    name: 'Git Status',
    category: 'context',
    description: 'Current branch, changed files, and recent commits. Grounds the model in repo state.',
    icon: '📊',
    promptFragmentPath: '__dynamic:git-context',
    tokenEstimate: 200,
    weight: 65,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'ctx-claude-md',
    name: 'CLAUDE.md',
    category: 'context',
    description: 'Project instructions from CLAUDE.md. User/project-specific directives.',
    icon: '📋',
    promptFragmentPath: '__dynamic:claude-md',
    tokenEstimate: 300,
    weight: 75,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'ctx-projects',
    name: 'Project Index',
    category: 'context',
    description: 'List of all kyl-solutions projects. Quick reference without filesystem exploration.',
    icon: '📁',
    promptFragmentPath: '__dynamic:project-index',
    tokenEstimate: 150,
    weight: 40,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  // ── SKILLS MODULES ──────────────────────────────────────────────────────

  {
    id: 'skills-read',
    name: 'Read Tools',
    category: 'skills',
    description: 'File reading, directory listing, and code search. The eyes of the operation.',
    icon: '👁️',
    promptFragment: `## Read Tools Available
- read_file — Read file contents (max 1MB)
- list_directory — List directory entries
- grep_files — Search for code patterns
- web_fetch — Fetch and read URL content (max 8KB)`,
    enableTools: ['read_file', 'list_directory', 'grep_files', 'web_fetch'],
    tokenEstimate: 80,
    weight: 55,
    requiresAgenticLoop: true,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'skills-write',
    name: 'Write Tools',
    category: 'skills',
    description: 'File creation and editing. Wire this when the model should be able to modify code.',
    icon: '✏️',
    promptFragment: `## Write Tools Available
- write_file — Create or overwrite files (parent dirs auto-created)
- edit_file — Replace exact text matches in files

**Rules:**
- Always read_file before editing
- Include enough context in old_text for unique match
- Prefer edit_file over write_file for existing files`,
    enableTools: ['write_file', 'edit_file'],
    tokenEstimate: 100,
    weight: 50,
    requiresAgenticLoop: true,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'skills-exec',
    name: 'Shell Execute',
    category: 'skills',
    description: 'Run shell commands (git, npm, tests, builds). Wire this for full agentic capability.',
    icon: '⚡',
    promptFragment: `## Execute Tools Available
- run_command — Execute shell commands (bash, default 30s timeout, max 120s)

**Rules:**
- Set cwd to the project directory
- For destructive ops (rm, git reset), confirm with user first`,
    enableTools: ['run_command'],
    tokenEstimate: 60,
    weight: 45,
    requiresAgenticLoop: true,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'skills-mcp',
    name: 'MCP Bridge',
    category: 'skills',
    description: 'Connects all configured MCP servers. Tools are dynamically loaded from connected servers.',
    icon: '🔌',
    // Tools are dynamically loaded from mcpManager at runtime
    enableTools: ['__mcp_all__'],
    tokenEstimate: 200,
    weight: 42,
    requiresAgenticLoop: true,
    rackUnits: 2,
    source: 'builtin',
  },

  // ── AGENT MODULES ───────────────────────────────────────────────────────

  {
    id: 'agent-coder',
    name: 'Coder Agent',
    category: 'agent',
    description: 'Full coding agent: reads, writes, executes, tests. The complete development loop.',
    icon: '🤖',
    promptFragment: `## Agent Mode: Coder
You are operating as a coding agent. You have full access to the filesystem and can execute commands.

**Workflow:**
1. Think first — use the architecture map to identify relevant files
2. Read only what you need — go directly to specific files
3. Make changes, then verify (run tests/build)
4. Never explore from ~ — start from project paths

**Max 2 exploratory reads per task**, then act on what you found.`,
    enableTools: ['read_file', 'list_directory', 'grep_files', 'write_file', 'edit_file', 'run_command'],
    tokenEstimate: 150,
    weight: 85,
    requiresAgenticLoop: true,
    rackUnits: 2,
    source: 'builtin',
  },

  {
    id: 'agent-reviewer',
    name: 'Reviewer Agent',
    category: 'agent',
    description: 'Code review agent: reads and analyzes but never writes. Safe for review workflows.',
    icon: '🔍',
    promptFragment: `## Agent Mode: Reviewer
You are reviewing code. You can read files and search, but you CANNOT modify anything.
Provide clear, actionable feedback. Cite file paths and line numbers.`,
    enableTools: ['read_file', 'list_directory', 'grep_files'],
    tokenEstimate: 80,
    weight: 85,
    requiresAgenticLoop: true,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'agent-chat',
    name: 'Chat Mode',
    category: 'agent',
    description: 'Pure conversational mode. No tools, no context injection. Just the model talking.',
    icon: '💬',
    promptFragment: `You are a helpful assistant. Respond conversationally. You have no tools available — answer from your knowledge.`,
    enableTools: [],
    tokenEstimate: 30,
    weight: 90,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  // ── MEMORY MODULES ──────────────────────────────────────────────────────

  {
    id: 'mem-sessions',
    name: 'Session Memory',
    category: 'memory',
    description: 'Injects recent conversation summaries. Gives the model cross-session continuity.',
    icon: '🧠',
    promptFragmentPath: '__dynamic:session-summaries',
    tokenEstimate: 250,
    weight: 35,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  // ── GUARD MODULES ───────────────────────────────────────────────────────

  {
    id: 'guard-safety',
    name: 'Safety Rails',
    category: 'guard',
    description: 'Prevents destructive operations without confirmation. Always recommended.',
    icon: '🛡️',
    promptFragment: `## Safety Constraints
- NEVER execute rm -rf on system directories
- NEVER run git push --force without explicit user confirmation
- NEVER modify files outside the project workspace without asking
- NEVER expose API keys, tokens, or credentials in output
- For ANY destructive operation, state what you intend to do and wait for confirmation`,
    tokenEstimate: 80,
    weight: 92,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },

  {
    id: 'guard-scope',
    name: 'Scope Lock',
    category: 'guard',
    description: 'Restricts the model to a specific project directory. Prevents scope creep.',
    icon: '🔒',
    promptFragment: `## Scope Constraint
You are locked to the current project workspace. Do NOT:
- Navigate to parent directories above the workspace
- Read, write, or execute in unrelated projects
- Make changes to files you weren't asked about
Do exactly what was asked. Nothing more, nothing less.`,
    tokenEstimate: 70,
    weight: 91,
    requiresAgenticLoop: false,
    rackUnits: 1,
    source: 'builtin',
  },
];

/**
 * Inputs/outputs for all builtin processors.
 * Every processor has standard PROMPT IN/OUT for signal chaining.
 * Stored separately so the definition objects stay JSON-serializable.
 */
export function getProcessorPorts(processorId: string) {
  return {
    inputs: STANDARD_INPUTS,
    outputs: STANDARD_OUTPUTS,
  };
}

/** Look up a builtin processor by ID */
export function getBuiltinProcessor(id: string): ProcessorDefinition | undefined {
  return BUILTIN_PROCESSORS.find(p => p.id === id);
}
