import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { BUILTIN_PROCESSORS, getProcessorPorts } from './processor-definitions';
import type { ProcessorDefinition } from './processor-definitions';
import { getToolDefinitions, getAllToolDefinitions } from './tool-definitions';
import type { ToolDefinition } from './tool-definitions';
import { mcpManager } from '../mcp/client-manager';
import { getRecentSummaries } from '../relay/session-store';

// ─── Path resolution ────────────────────────────────────────────────────────
const MONOREPO_ROOT = path.resolve(__dirname, '../../../..');

// ─── Types ──────────────────────────────────────────────────────────────────

export interface WireDef {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: string;
}

export interface ResolvedChain {
  machineId: string;
  modelId: string;
  processors: ProcessorDefinition[];
  totalTokenEstimate: number;
  requiresAgenticLoop: boolean;
}

export interface ComposedPayload {
  systemPrompt: string;
  tools: ToolDefinition[];
  requiresAgenticLoop: boolean;
}

// ─── Wire graph walker ──────────────────────────────────────────────────────

/**
 * Port ID format: "{ownerId}:{direction}:{label}"
 * e.g. "my-mac:output:PROMPT", "ctx-git:input:PROMPT", "claude-opus:input:PROMPT"
 *
 * Walk the wire graph from a machine's output port to find:
 *   1. All processing modules in the signal path (ordered)
 *   2. The terminal model at the end of the chain
 *
 * Topology: Machine OUT → Processor IN → Processor OUT → ... → Model IN
 * Each step follows a data wire from the current node's output to the next node's input.
 */
export function resolveChain(
  machineId: string,
  wires: WireDef[],
  knownProcessorIds: string[],
  knownModelIds: string[]
): ResolvedChain | null {
  const processors: ProcessorDefinition[] = [];
  let currentOwnerId = machineId;
  const visited = new Set<string>();

  // Max 20 hops to prevent infinite loops
  for (let i = 0; i < 20; i++) {
    if (visited.has(currentOwnerId)) break;
    visited.add(currentOwnerId);

    // Find data wire from current node's output
    const wire = wires.find(w =>
      w.fromPortId.startsWith(currentOwnerId + ':') &&
      w.fromPortId.includes(':output:') &&
      w.signalType === 'data'
    );

    if (!wire) {
      // Dead end — try fallback: any data wire from this entity
      const fallback = wires.find(w =>
        w.fromPortId.startsWith(currentOwnerId + ':') &&
        w.signalType === 'data'
      );
      if (!fallback) break;
      const nextId = fallback.toPortId.split(':')[0];

      if (knownModelIds.includes(nextId)) {
        return buildResult(machineId, nextId, processors);
      }
      break;
    }

    const nextId = wire.toPortId.split(':')[0];

    // Is this a processing module?
    if (knownProcessorIds.includes(nextId)) {
      const def = BUILTIN_PROCESSORS.find(p => p.id === nextId);
      if (def) {
        processors.push(def);
      }
      // TODO: Also check user-defined processors from config
      currentOwnerId = nextId;
      continue;
    }

    // Is this a model? Chain terminates here.
    if (knownModelIds.includes(nextId)) {
      return buildResult(machineId, nextId, processors);
    }

    // Unknown entity — stop
    break;
  }

  // If we collected processors but never reached a model, check if
  // the last processor connects directly to a model
  if (processors.length > 0) {
    const lastProcessor = processors[processors.length - 1];
    const terminalWire = wires.find(w =>
      w.fromPortId.startsWith(lastProcessor.id + ':') &&
      w.signalType === 'data'
    );
    if (terminalWire) {
      const terminalId = terminalWire.toPortId.split(':')[0];
      if (knownModelIds.includes(terminalId)) {
        return buildResult(machineId, terminalId, processors);
      }
    }
  }

  // Legacy fallback: direct machine → model wire (no processors)
  const directWire = wires.find(w =>
    w.fromPortId.startsWith(machineId + ':') &&
    w.signalType === 'data' &&
    knownModelIds.includes(w.toPortId.split(':')[0])
  );
  if (directWire) {
    return buildResult(machineId, directWire.toPortId.split(':')[0], []);
  }

  return null;
}

function buildResult(
  machineId: string,
  modelId: string,
  processors: ProcessorDefinition[]
): ResolvedChain {
  return {
    machineId,
    modelId,
    processors,
    totalTokenEstimate: processors.reduce((sum, p) => sum + p.tokenEstimate, 0),
    requiresAgenticLoop: processors.some(p => p.requiresAgenticLoop),
  };
}

// ─── Payload composition ────────────────────────────────────────────────────

/**
 * Given a resolved chain, compose the final system prompt and tool list.
 * This replaces the monolithic `getSystemPrompt()` function.
 *
 * If no processors are wired, falls back to a minimal identity prompt.
 */
export function composePayload(
  chain: ResolvedChain
): ComposedPayload {
  const fragments: Array<{ weight: number; text: string }> = [];
  const enabledToolIds = new Set<string>();
  let needsMcpTools = false;

  // Sort processors by weight (highest first = earliest in prompt)
  const sorted = [...chain.processors].sort((a, b) => b.weight - a.weight);

  for (const proc of sorted) {
    // Resolve prompt fragment
    let text = proc.promptFragment || '';
    if (proc.promptFragmentPath) {
      text = resolveDynamicFragment(proc.promptFragmentPath, chain.machineId, chain.modelId);
    }

    if (text) {
      fragments.push({ weight: proc.weight, text });
    }

    // Collect enabled tools
    if (proc.enableTools) {
      if (proc.enableTools.includes('__mcp_all__')) {
        needsMcpTools = true;
      } else {
        proc.enableTools.forEach(t => enabledToolIds.add(t));
      }
    }
  }

  // Build system prompt
  const systemPrompt = buildSystemPrompt(chain, fragments);

  // Build tool list
  const tools = buildToolList(enabledToolIds, needsMcpTools);

  return {
    systemPrompt,
    tools,
    requiresAgenticLoop: chain.requiresAgenticLoop,
  };
}

// ─── System prompt builder ──────────────────────────────────────────────────

function buildSystemPrompt(
  chain: ResolvedChain,
  fragments: Array<{ weight: number; text: string }>
): string {
  if (fragments.length === 0) {
    // No processors wired — bare minimum prompt
    return `You are an AI assistant running as ${chain.modelId} on machine "${chain.machineId}" via KYLIDESCOPE. Respond helpfully and concisely.`;
  }

  // Compose fragments in weight order (already sorted)
  const header = `Running as ${chain.modelId} on machine "${chain.machineId}"\nSignal chain: ${chain.machineId} → ${chain.processors.map(p => p.name).join(' → ')} → ${chain.modelId}`;

  const body = fragments.map(f => f.text).join('\n\n---\n\n');

  return `${header}\n\n${body}`;
}

// ─── Tool list builder ──────────────────────────────────────────────────────

function buildToolList(
  enabledToolIds: Set<string>,
  includeMcpTools: boolean
): ToolDefinition[] {
  if (enabledToolIds.size === 0 && !includeMcpTools) {
    return []; // No tools — pure chat mode
  }

  const allBuiltIn = getToolDefinitions();
  const tools: ToolDefinition[] = [];

  // Filter built-in tools to only those enabled by wired processors
  for (const tool of allBuiltIn) {
    if (enabledToolIds.has(tool.name)) {
      tools.push(tool);
    }
  }

  // Add MCP tools if the MCP Bridge module is wired
  if (includeMcpTools) {
    const mcpTools = mcpManager.getAnthropicTools() as ToolDefinition[];
    tools.push(...mcpTools);
  }

  return tools;
}

// ─── Dynamic fragment resolvers ─────────────────────────────────────────────
// These generate prompt fragments at runtime from the environment.

function resolveDynamicFragment(
  path_: string,
  machineId: string,
  modelId: string
): string {
  switch (path_) {
    case '__dynamic:architecture-map':
      return resolveArchitectureMap();
    case '__dynamic:git-context':
      return resolveGitContext();
    case '__dynamic:claude-md':
      return resolveClaudeMd();
    case '__dynamic:project-index':
      return resolveProjectIndex();
    case '__dynamic:session-summaries':
      return resolveSessionSummaries();
    default:
      // Treat as a real file path
      return resolveFilePath(path_);
  }
}

function resolveArchitectureMap(): string {
  const serverSrc = path.join(MONOREPO_ROOT, 'packages/server/src');
  const clientSrc = path.join(MONOREPO_ROOT, 'packages/client/src');

  const lines: string[] = [
    `## KYLIDESCOPE Architecture`,
    `Workspace: ${MONOREPO_ROOT}`,
    `Monorepo: packages/client (React 19 + Vite + Tailwind + Zustand) + packages/server (Express + TS)`,
    '',
    `### Server (packages/server/src/)`,
  ];

  for (const dir of ['engine', 'providers', 'routes', 'relay', 'mcp', 'utils']) {
    const dirPath = path.join(serverSrc, dir);
    try {
      if (fs.existsSync(dirPath)) {
        const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.ts')).sort();
        lines.push(`- ${dir}/: ${files.join(', ')}`);
      }
    } catch { /* skip */ }
  }

  try {
    const topFiles = fs.readdirSync(serverSrc).filter(f => f.endsWith('.ts')).sort();
    if (topFiles.length > 0) lines.push(`- (root): ${topFiles.join(', ')}`);
  } catch { /* skip */ }

  lines.push('', '### Client (packages/client/src/)');
  for (const dir of ['components', 'store', 'lib', 'types', 'styles']) {
    const dirPath = path.join(clientSrc, dir);
    try {
      if (fs.existsSync(dirPath)) {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        const subDirs = entries.filter(e => e.isDirectory()).map(e => e.name);
        for (const sub of subDirs) {
          try {
            const subFiles = fs.readdirSync(path.join(dirPath, sub))
              .filter(f => f.endsWith('.ts') || f.endsWith('.tsx')).sort();
            lines.push(`- ${dir}/${sub}/: ${subFiles.join(', ')}`);
          } catch { /* skip */ }
        }
        const files = entries.filter(e => e.isFile() && (e.name.endsWith('.ts') || e.name.endsWith('.tsx'))).map(e => e.name);
        if (files.length > 0) lines.push(`- ${dir}/: ${files.join(', ')}`);
      }
    } catch { /* skip */ }
  }

  return lines.join('\n');
}

function resolveGitContext(): string {
  try {
    let dir = path.resolve(MONOREPO_ROOT);
    const root = path.parse(dir).root;
    while (dir !== root) {
      if (fs.existsSync(path.join(dir, '.git'))) break;
      dir = path.dirname(dir);
    }
    if (dir === root) return '';

    const branch = execSync('git branch --show-current 2>/dev/null', { cwd: dir, timeout: 3000, encoding: 'utf-8' }).trim();
    const status = execSync('git status --short 2>/dev/null | head -20', { cwd: dir, timeout: 5000, encoding: 'utf-8' }).trim();
    const log = execSync('git log --oneline -10 2>/dev/null', { cwd: dir, timeout: 5000, encoding: 'utf-8' }).trim();

    let ctx = `## Git Status\nBranch: ${branch}`;
    if (status) ctx += `\nChanged files:\n${status}`;
    if (log) ctx += `\nRecent commits:\n${log}`;
    return ctx;
  } catch { return ''; }
}

function resolveClaudeMd(): string {
  try {
    const p = path.join(MONOREPO_ROOT, 'CLAUDE.md');
    if (fs.existsSync(p)) {
      return `## Project Instructions (CLAUDE.md)\n${fs.readFileSync(p, 'utf-8').slice(0, 4000)}`;
    }
  } catch { /* skip */ }
  return '';
}

function resolveProjectIndex(): string {
  const devDir = path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');
  try {
    if (!fs.existsSync(devDir)) return '';
    const entries = fs.readdirSync(devDir, { withFileTypes: true });
    const projects = entries
      .filter(e => e.isDirectory() && !e.name.startsWith('.'))
      .slice(0, 30)
      .map(e => e.name);
    if (projects.length === 0) return '';
    return `## Other KYL Projects\n${projects.join(', ')}\nPath: ${devDir}/{name}/`;
  } catch { return ''; }
}

function resolveSessionSummaries(): string {
  try {
    const summaries = getRecentSummaries(undefined, 3);
    if (summaries.length === 0) return '';
    const lines = summaries.map(
      s => `- **${s.title}** (${new Date(s.updatedAt).toLocaleDateString()}): ${s.summary}`
    );
    return `## Recent Conversations\n${lines.join('\n')}`;
  } catch { return ''; }
}

function resolveFilePath(filePath: string): string {
  try {
    const resolved = path.isAbsolute(filePath) ? filePath : path.join(MONOREPO_ROOT, filePath);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return fs.readFileSync(resolved, 'utf-8').slice(0, 4000);
    }
  } catch { /* skip */ }
  return '';
}
