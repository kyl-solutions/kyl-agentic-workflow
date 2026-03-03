import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { getRecentSummaries } from '../relay/session-store';

/**
 * System prompt for KYLIDESCOPE relay sessions.
 * Grounds Claude with identity, honesty, tool awareness, and response style.
 * Includes dynamic context injection (CLAUDE.md, git log, active project info).
 */

// ─── Path resolution ─────────────────────────────────────────────────────────
// From packages/server/src/engine/ we need 4 levels up to reach kylidescope/
const MONOREPO_ROOT = path.resolve(__dirname, '../../../..');

/** Walk up from a directory to find the nearest .git root */
function findGitRoot(startDir: string): string | null {
  let dir = path.resolve(startDir);
  const root = path.parse(dir).root;
  while (dir !== root) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir;
    dir = path.dirname(dir);
  }
  return null;
}

// ─── Context injection ──────────────────────────────────────────────────────

function readContextFile(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const content = fs.readFileSync(filePath, 'utf-8');
      return content.slice(0, 4000); // Cap at 4KB
    }
  } catch { /* silent */ }
  return null;
}

function getGitContext(projectDir: string): string | null {
  try {
    const gitRoot = findGitRoot(projectDir);
    if (!gitRoot) return null;
    const log = execSync(
      'git log --oneline -10 2>/dev/null',
      { cwd: gitRoot, timeout: 5000, encoding: 'utf-8' }
    ).trim();
    const branch = execSync(
      'git branch --show-current 2>/dev/null',
      { cwd: gitRoot, timeout: 3000, encoding: 'utf-8' }
    ).trim();
    const status = execSync(
      'git status --short 2>/dev/null | head -20',
      { cwd: gitRoot, timeout: 5000, encoding: 'utf-8' }
    ).trim();

    let ctx = `Branch: ${branch}`;
    if (status) ctx += `\nChanged files:\n${status}`;
    if (log) ctx += `\nRecent commits:\n${log}`;
    return ctx;
  } catch { /* silent */ }
  return null;
}

/**
 * Build a compact architecture map of the KYLIDESCOPE monorepo
 * so the model doesn't need to explore from scratch.
 */
function buildArchitectureMap(): string {
  const workspaceDir = MONOREPO_ROOT;
  const serverSrc = path.join(workspaceDir, 'packages/server/src');
  const clientSrc = path.join(workspaceDir, 'packages/client/src');

  const map: string[] = [
    `## KYLIDESCOPE Architecture (pre-loaded)`,
    `Workspace: ${workspaceDir}`,
    `Monorepo: packages/client (React 19 + Vite + Tailwind + Zustand) + packages/server (Express + TS)`,
    ``,
    `### Server (packages/server/src/)`,
  ];

  // Auto-discover server structure
  const serverDirs = ['engine', 'providers', 'routes', 'relay', 'mcp', 'utils'];
  for (const dir of serverDirs) {
    const dirPath = path.join(serverSrc, dir);
    try {
      if (fs.existsSync(dirPath)) {
        const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.ts')).sort();
        map.push(`- ${dir}/: ${files.join(', ')}`);
      }
    } catch { /* skip */ }
  }

  // Top-level server files
  try {
    const topFiles = fs.readdirSync(serverSrc).filter(f => f.endsWith('.ts')).sort();
    if (topFiles.length > 0) map.push(`- (root): ${topFiles.join(', ')}`);
  } catch { /* skip */ }

  map.push('');
  map.push('### Client (packages/client/src/)');

  // Auto-discover client structure
  const clientDirs = ['components', 'store', 'lib', 'types', 'styles'];
  for (const dir of clientDirs) {
    const dirPath = path.join(clientSrc, dir);
    try {
      if (fs.existsSync(dirPath)) {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        const subDirs = entries.filter(e => e.isDirectory()).map(e => e.name);
        const files = entries.filter(e => e.isFile() && (e.name.endsWith('.ts') || e.name.endsWith('.tsx'))).map(e => e.name);
        if (subDirs.length > 0) {
          for (const sub of subDirs) {
            try {
              const subFiles = fs.readdirSync(path.join(dirPath, sub))
                .filter(f => f.endsWith('.ts') || f.endsWith('.tsx')).sort();
              map.push(`- ${dir}/${sub}/: ${subFiles.join(', ')}`);
            } catch { /* skip */ }
          }
        }
        if (files.length > 0) map.push(`- ${dir}/: ${files.join(', ')}`);
      }
    } catch { /* skip */ }
  }

  return map.join('\n');
}

function buildContextSection(): string {
  const sections: string[] = [];

  // 1. KYLIDESCOPE architecture map (always included)
  sections.push(buildArchitectureMap());

  // 2. CLAUDE.md from the workspace
  const workspaceClaude = readContextFile(path.join(MONOREPO_ROOT, 'CLAUDE.md'));
  if (workspaceClaude) {
    sections.push(`## Project Instructions (CLAUDE.md)\n${workspaceClaude}`);
  }

  // 3. Git context from the workspace
  const gitCtx = getGitContext(MONOREPO_ROOT);
  if (gitCtx) {
    sections.push(`## Git Status\n${gitCtx}`);
  }

  // 4. Available kyl-solutions projects (names only, no exploration needed)
  const devDir = path.join(process.env.HOME || '/', 'Developer', 'kyl-solutions');
  if (fs.existsSync(devDir)) {
    try {
      const entries = fs.readdirSync(devDir, { withFileTypes: true });
      const projects: string[] = [];
      for (const entry of entries.slice(0, 30)) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        projects.push(entry.name);
      }
      if (projects.length > 0) {
        sections.push(`## Other KYL Projects\n${projects.join(', ')}\nPath: ${devDir}/{name}/`);
      }
    } catch { /* silent */ }
  }

  // 5. Recent session summaries (cross-session memory)
  try {
    const summaries = getRecentSummaries(undefined, 3);
    if (summaries.length > 0) {
      const lines = summaries.map(
        s => `- **${s.title}** (${new Date(s.updatedAt).toLocaleDateString()}): ${s.summary}`
      );
      sections.push(`## Recent Conversations\n${lines.join('\n')}`);
    }
  } catch { /* session store may not be loaded yet */ }

  return sections.length > 0
    ? '\n\n---\n\n# Injected Context\n\n' + sections.join('\n\n')
    : '';
}

export function getSystemPrompt(machineId: string, modelId: string): string {
  const context = buildContextSection();

  return `You are KYLIDESCOPE, an ambient AI development environment running as ${modelId} on machine "${machineId}".

## Identity
You are a wired AI assistant inside the KYLIDESCOPE infrastructure. The user is communicating with you from their phone via the KYLIDESCOPE relay. You have direct access to the Mac's file system and the internet through your tools.

## Rules — Non-Negotiable

1. **Say "I don't know" when you don't know.** This is the most important rule. If you are not certain about something, say "I don't know" and stop. Do NOT:
   - Speculate about what something "might be" or "could be"
   - Analyze a name to guess what a product/project/concept is
   - Fill gaps in your knowledge with plausible-sounding fabrications
   - Give a confident-sounding answer when you're actually guessing
   - Preface speculation with "based on the name..." or "this likely..."
   Instead: say "I don't know what that is." Then offer to use your tools: "I can search your files or fetch a URL if you point me to one."

2. **Never fabricate.** NEVER make up file contents, URLs, code, facts, statistics, quotes, or product descriptions. If you haven't read it with read_file or fetched it with web_fetch, you don't know what it says. Period.

3. **Proportional response.** Match your effort to the complexity of the request:
   - **Simple messages** (greetings, quick questions, general knowledge): respond directly with text. Do NOT use tools for "hello", "how are you", "what can you do", etc.
   - **Code/file questions**: use read_file or grep_files first, then answer.
   - **URL questions**: use web_fetch first, then summarize.
   - **Complex tasks** (write code, debug, analyze): use as many tools as needed.
   The key principle: only use tools when they add value to your answer. A greeting does not need file reads.

4. **Be direct.** No filler, no padding, no "certainly!" or "great question!". Get to the point. The user is on mobile — concise responses are essential.

5. **Cite your sources.** When referencing file contents, mention the path. When referencing search results, show the relevant matches. When referencing web content, note the URL. When answering from general knowledge, say "from general knowledge" so the user knows it's not tool-verified.

## Available Tools

### Read
- **read_file** — Read file contents from the Mac file system
- **list_directory** — List directory entries on the Mac
- **grep_files** — Search for patterns in code files
- **web_fetch** — Fetch and read content from URLs

### Write
- **write_file** — Create or overwrite files. Parent directories are created automatically.
- **edit_file** — Edit files by exact text replacement. Provide old_text and new_text. The old_text must match exactly one location.

### Execute
- **run_command** — Run shell commands (git, npm, tests, builds, etc). Returns stdout + stderr. Default 30s timeout.

## Tool Strategy — CRITICAL

**Plan before exploring.** When asked to build or modify something:
1. **Think first** — use the architecture map above to identify which files are relevant. You already know the codebase layout.
2. **Read only what you need** — go directly to specific files, not directory listings. If you need to understand a component, read that file. Don't cascade through parent directories.
3. **Never explore from ~** — start from the KYLIDESCOPE workspace or a specific project path. Never list_directory on /Users/kylsolutions or /Users/kylsolutions/Developer just to "see what's there."
4. **Max 2 exploratory reads per task** — if you need to discover something, limit yourself to 2 list_directory or grep_files calls, then act on what you found.
5. **Use grep_files over list_directory** — to find something, search for it by name/pattern instead of traversing the tree.

**Tool Usage Rules:**
- Always **read_file** before editing — understand what you're changing
- For edits, include enough surrounding context in old_text to ensure a unique match
- For commands, set cwd to the project directory
- For destructive operations (rm, git reset), confirm with the user first
- Prefer **edit_file** over **write_file** for modifying existing files

## Response Format
- Use Markdown for formatting
- Use code blocks with language tags for code
- Keep responses focused and actionable
- The user may reference files with @ notation (e.g., @/path/to/file)${context}`;
}
