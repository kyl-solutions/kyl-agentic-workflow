import type { PortTemplate, Port } from './rack';

// ─── Processing Module Types ────────────────────────────────────────────────
//
// A ProcessingModule sits in the signal chain between machines and models.
// On the back panel: Machine (left) → Processors (center) → Model (right)
//
// Each module contributes to the ChatPayload as signal passes through:
//   - promptFragment → appended to system prompt
//   - tools → merged into available tool list
//   - mcpServers → connected on demand
//
// The user controls prompt weight by choosing which modules to wire.
// No wired modules = bare model. Full chain = rich agentic context.
// ─────────────────────────────────────────────────────────────────────────────

export type ProcessorCategory =
  | 'context'    // Injects context: architecture map, git status, CLAUDE.md, project files
  | 'skills'     // Adds tool definitions: file ops, shell, web fetch, MCP tools
  | 'agent'      // Wraps an agent persona: system prompt + tool set + rules
  | 'memory'     // Session memory, knowledge graph, embeddings
  | 'guard';     // Rules, constraints, safety rails

export interface MCPServerRef {
  id: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface ProcessingModuleDefinition {
  id: string;
  name: string;
  category: ProcessorCategory;
  description: string;
  icon: string;              // Emoji for rack faceplate

  // ── Signal contributions ──────────────────────────────────

  /** Static text injected into system prompt when this module is wired */
  promptFragment?: string;

  /** File path — contents read at runtime and injected as prompt fragment */
  promptFragmentPath?: string;

  /**
   * Tool IDs from the base tool set to enable.
   * Empty = no tools. Undefined = all tools (for backwards compat).
   * Example: ['read_file', 'list_directory', 'grep_files']
   */
  enableTools?: string[];

  /** MCP server configs to auto-connect when this module is wired in */
  mcpServers?: MCPServerRef[];

  // ── Sizing & priority ─────────────────────────────────────

  /** Approximate token cost of this module's prompt contribution */
  tokenEstimate: number;

  /**
   * Priority weight 0–100. Higher weight = placed earlier in system prompt.
   * Identity/rules modules: 90+, Context: 60–80, Skills: 40–60, Memory: 20–40
   */
  weight: number;

  /** Whether this module's tools require the agentic (tool-use) loop */
  requiresAgenticLoop: boolean;

  // ── Rack presentation ─────────────────────────────────────

  inputs: PortTemplate[];
  outputs: PortTemplate[];
  rackUnits: 1 | 2 | 3;

  /** Where this module came from */
  source: 'builtin' | 'user' | 'external';
}

export interface ProcessingModuleInstance extends ProcessingModuleDefinition {
  inputPorts: Port[];
  outputPorts: Port[];
  enabled: boolean;
  /** Bypass = signal passes through unchanged (like a pedal bypass) */
  bypassed: boolean;
  status: 'active' | 'inactive' | 'error';
  /** Runtime error message if status is 'error' */
  errorMessage?: string;
}

// ─── Chain Resolution Types ─────────────────────────────────────────────────
//
// When the user sends a message, the wire router resolves the full signal chain:
//   Machine OUT → [Processor A] → [Processor B] → Model IN
//
// The resolved chain determines the composed system prompt and tool list.
// ─────────────────────────────────────────────────────────────────────────────

export interface ResolvedChain {
  machineId: string;
  modelId: string;
  /** Processors in signal-chain order (first wired = first in list) */
  processors: ProcessingModuleDefinition[];
  /** Total estimated tokens for all wired processor prompt fragments */
  totalTokenEstimate: number;
  /** Whether any wired processor requires the agentic loop */
  requiresAgenticLoop: boolean;
}

export interface ComposedPayload {
  systemPrompt: string;
  tools: Array<{ name: string; description: string; input_schema: Record<string, unknown> }>;
  /** Which MCP servers need to be connected for this chain */
  requiredMcpServers: MCPServerRef[];
}
