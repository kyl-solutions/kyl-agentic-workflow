import fs from 'fs';
import path from 'path';
import { execSync, exec } from 'child_process';
import { promisify } from 'util';
import https from 'https';
import http from 'http';
import { mcpManager } from '../mcp/client-manager';

const execAsync = promisify(exec);

const ALLOWED_ROOTS = ['/Users/kylsolutions'];
const MAX_FILE_SIZE = 1024 * 1024; // 1MB
const MAX_GREP_LINES = 100;
const GREP_TIMEOUT_MS = 10_000;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_FETCH_SIZE = 8 * 1024; // 8KB
const DEFAULT_CMD_TIMEOUT = 30_000;
const MAX_CMD_TIMEOUT = 120_000;
const MAX_CMD_OUTPUT = 256 * 1024; // 256KB

export interface ToolResult {
  content: string;
  isError: boolean;
}

function isPathAllowed(p: string): boolean {
  const resolved = path.resolve(p);
  return ALLOWED_ROOTS.some(root => resolved.startsWith(root));
}

function pathDenied(p: string): ToolResult {
  return {
    content: `Access denied: "${p}" is outside allowed directories (${ALLOWED_ROOTS.join(', ')})`,
    isError: true,
  };
}

// ─── Tool implementations ───────────────────────────────────────────────────

function readFile(input: Record<string, unknown>): ToolResult {
  const filePath = input.path as string;
  if (!filePath) return { content: 'Missing required parameter: path', isError: true };
  if (!isPathAllowed(filePath)) return pathDenied(filePath);

  try {
    if (!fs.existsSync(filePath)) {
      return { content: `File not found: ${filePath}`, isError: true };
    }

    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      return { content: `Path is a directory, not a file: ${filePath}`, isError: true };
    }
    if (stat.size > MAX_FILE_SIZE) {
      return { content: `File too large (${(stat.size / 1024).toFixed(0)}KB, max ${MAX_FILE_SIZE / 1024}KB): ${filePath}`, isError: true };
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return { content, isError: false };
  } catch (e) {
    return { content: `Error reading file: ${e instanceof Error ? e.message : String(e)}`, isError: true };
  }
}

function listDirectory(input: Record<string, unknown>): ToolResult {
  const dirPath = input.path as string;
  if (!dirPath) return { content: 'Missing required parameter: path', isError: true };
  if (!isPathAllowed(dirPath)) return pathDenied(dirPath);

  try {
    if (!fs.existsSync(dirPath)) {
      return { content: `Directory not found: ${dirPath}`, isError: true };
    }

    const stat = fs.statSync(dirPath);
    if (!stat.isDirectory()) {
      return { content: `Path is a file, not a directory: ${dirPath}`, isError: true };
    }

    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== '__pycache__')
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      })
      .map(e => `${e.isDirectory() ? '📁' : '📄'} ${e.name}`);

    if (entries.length === 0) {
      return { content: `Directory is empty: ${dirPath}`, isError: false };
    }

    return { content: entries.join('\n'), isError: false };
  } catch (e) {
    return { content: `Error listing directory: ${e instanceof Error ? e.message : String(e)}`, isError: true };
  }
}

function grepFiles(input: Record<string, unknown>): ToolResult {
  const pattern = input.pattern as string;
  const dirPath = input.path as string;
  const include = input.include as string | undefined;

  if (!pattern) return { content: 'Missing required parameter: pattern', isError: true };
  if (!dirPath) return { content: 'Missing required parameter: path', isError: true };
  if (!isPathAllowed(dirPath)) return pathDenied(dirPath);

  if (!fs.existsSync(dirPath)) {
    return { content: `Directory not found: ${dirPath}`, isError: true };
  }

  try {
    // Build grep command with safe arguments
    const args = ['-rn', '--color=never', '-m', '5']; // max 5 matches per file

    if (include) {
      args.push('--include', include);
    }

    // Exclude common noise
    args.push(
      '--exclude-dir=node_modules',
      '--exclude-dir=.git',
      '--exclude-dir=dist',
      '--exclude-dir=build',
      '--exclude-dir=__pycache__',
    );

    // Escape the pattern for shell safety (single-quote wrap)
    const safePattern = pattern.replace(/'/g, "'\\''");
    const safePath = dirPath.replace(/'/g, "'\\''");
    const cmd = `grep ${args.join(' ')} '${safePattern}' '${safePath}' 2>/dev/null | head -n ${MAX_GREP_LINES}`;

    const result = execSync(cmd, {
      timeout: GREP_TIMEOUT_MS,
      encoding: 'utf-8',
      maxBuffer: 512 * 1024,
    });

    if (!result.trim()) {
      return { content: `No matches found for "${pattern}" in ${dirPath}`, isError: false };
    }

    return { content: result.trim(), isError: false };
  } catch (e: unknown) {
    // grep returns exit code 1 when no matches found
    if (e && typeof e === 'object' && 'status' in e && (e as { status: number }).status === 1) {
      return { content: `No matches found for "${pattern}" in ${dirPath}`, isError: false };
    }
    return { content: `Grep error: ${e instanceof Error ? e.message : String(e)}`, isError: true };
  }
}

function webFetch(input: Record<string, unknown>): Promise<ToolResult> {
  const url = input.url as string;
  if (!url) return Promise.resolve({ content: 'Missing required parameter: url', isError: true });

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return Promise.resolve({ content: `Invalid URL: ${url}`, isError: true });
  }

  return new Promise<ToolResult>((resolve) => {
    const isHttps = parsed.protocol === 'https:';
    const mod = isHttps ? https : http;

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers: {
        'User-Agent': 'KYLIDESCOPE/1.0 (tool-fetch)',
        'Accept': 'text/html,application/json,text/plain,*/*',
      },
      timeout: FETCH_TIMEOUT_MS,
      rejectUnauthorized: false, // Dev environment — accept self-signed certs
    };

    const req = mod.request(options, (res) => {
      // Follow redirects (one level)
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const redirectInput = { url: res.headers.location };
        webFetch(redirectInput).then(resolve);
        return;
      }

      if (res.statusCode && res.statusCode >= 400) {
        resolve({ content: `HTTP ${res.statusCode}: ${res.statusMessage}`, isError: true });
        return;
      }

      const contentType = res.headers['content-type'] || '';
      const chunks: Buffer[] = [];

      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        let text = Buffer.concat(chunks).toString('utf-8');

        // Strip HTML if needed
        if (contentType.includes('html')) {
          text = text.replace(/<script[\s\S]*?<\/script>/gi, '');
          text = text.replace(/<style[\s\S]*?<\/style>/gi, '');
          text = text.replace(/<[^>]+>/g, ' ');
          text = text.replace(/\s+/g, ' ').trim();
          text = text
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&nbsp;/g, ' ');
        }

        if (text.length > MAX_FETCH_SIZE) {
          text = text.slice(0, MAX_FETCH_SIZE) + '\n\n... [truncated at 8KB]';
        }

        resolve({ content: text, isError: false });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ content: `Request timed out after ${FETCH_TIMEOUT_MS / 1000}s: ${url}`, isError: true });
    });

    req.on('error', (e) => {
      resolve({ content: `Fetch error: ${e.message}`, isError: true });
    });

    req.end();
  });
}

// ─── Write / Edit / Run ──────────────────────────────────────────────────────

function writeFile(input: Record<string, unknown>): ToolResult {
  const filePath = input.path as string;
  const content = input.content as string;
  if (!filePath) return { content: 'Missing required parameter: path', isError: true };
  if (content === undefined || content === null) return { content: 'Missing required parameter: content', isError: true };
  if (!isPathAllowed(filePath)) return pathDenied(filePath);

  try {
    const bytes = Buffer.byteLength(content, 'utf-8');
    if (bytes > MAX_FILE_SIZE) {
      return { content: `Content too large (${(bytes / 1024).toFixed(0)}KB, max ${MAX_FILE_SIZE / 1024}KB)`, isError: true };
    }

    // Create parent directories if they don't exist
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const existed = fs.existsSync(filePath);
    fs.writeFileSync(filePath, content, 'utf-8');

    return {
      content: `${existed ? 'Updated' : 'Created'} ${filePath} (${bytes} bytes)`,
      isError: false,
    };
  } catch (e) {
    return { content: `Error writing file: ${e instanceof Error ? e.message : String(e)}`, isError: true };
  }
}

function editFile(input: Record<string, unknown>): ToolResult {
  const filePath = input.path as string;
  const oldText = input.old_text as string;
  const newText = input.new_text as string;

  if (!filePath) return { content: 'Missing required parameter: path', isError: true };
  if (!oldText) return { content: 'Missing required parameter: old_text', isError: true };
  if (newText === undefined || newText === null) return { content: 'Missing required parameter: new_text', isError: true };
  if (!isPathAllowed(filePath)) return pathDenied(filePath);

  try {
    if (!fs.existsSync(filePath)) {
      return { content: `File not found: ${filePath}`, isError: true };
    }

    const original = fs.readFileSync(filePath, 'utf-8');

    // Count occurrences to ensure uniqueness
    let count = 0;
    let idx = 0;
    while ((idx = original.indexOf(oldText, idx)) !== -1) {
      count++;
      idx += oldText.length;
    }

    if (count === 0) {
      return { content: `old_text not found in ${filePath}. Make sure it matches exactly (including whitespace and newlines).`, isError: true };
    }
    if (count > 1) {
      return { content: `old_text found ${count} times in ${filePath}. Include more surrounding context to make the match unique.`, isError: true };
    }

    const updated = original.replace(oldText, newText);
    fs.writeFileSync(filePath, updated, 'utf-8');

    // Show a compact diff summary
    const oldLines = oldText.split('\n').length;
    const newLines = newText.split('\n').length;
    return {
      content: `Edited ${filePath}: replaced ${oldLines} line${oldLines !== 1 ? 's' : ''} with ${newLines} line${newLines !== 1 ? 's' : ''}`,
      isError: false,
    };
  } catch (e) {
    return { content: `Error editing file: ${e instanceof Error ? e.message : String(e)}`, isError: true };
  }
}

async function runCommand(input: Record<string, unknown>): Promise<ToolResult> {
  const command = input.command as string;
  const cwd = (input.cwd as string) || '/Users/kylsolutions';
  const timeoutMs = Math.min(
    Math.max((input.timeout_ms as number) || DEFAULT_CMD_TIMEOUT, 1000),
    MAX_CMD_TIMEOUT
  );

  if (!command) return { content: 'Missing required parameter: command', isError: true };
  if (!isPathAllowed(cwd)) return pathDenied(cwd);

  // Verify cwd exists
  if (!fs.existsSync(cwd)) {
    return { content: `Working directory not found: ${cwd}`, isError: true };
  }

  try {
    console.log(`[tool] run_command: ${command} (cwd: ${cwd}, timeout: ${timeoutMs}ms)`);

    const { stdout, stderr } = await execAsync(command, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: MAX_CMD_OUTPUT,
      shell: '/bin/bash',
      env: { ...process.env, FORCE_COLOR: '0' }, // no ANSI color codes
    });

    let output = '';
    if (stdout.trim()) output += stdout.trim();
    if (stderr.trim()) {
      if (output) output += '\n\n--- stderr ---\n';
      output += stderr.trim();
    }

    if (!output) output = '(no output)';

    // Truncate if too long
    if (output.length > MAX_CMD_OUTPUT) {
      output = output.slice(0, MAX_CMD_OUTPUT) + '\n\n... [truncated at 256KB]';
    }

    return { content: output, isError: false };
  } catch (e: unknown) {
    const err = e as { stdout?: string; stderr?: string; code?: number; killed?: boolean; message?: string };

    // Command exited with non-zero but produced output
    if (err.stdout || err.stderr) {
      let output = '';
      if (err.stdout?.trim()) output += err.stdout.trim();
      if (err.stderr?.trim()) {
        if (output) output += '\n\n--- stderr ---\n';
        output += err.stderr.trim();
      }
      if (err.killed) {
        output += `\n\n[Process killed — timeout after ${timeoutMs / 1000}s]`;
      } else if (err.code !== undefined) {
        output += `\n\n[Exit code: ${err.code}]`;
      }
      return { content: output || '(no output)', isError: true };
    }

    return { content: `Command failed: ${err.message || String(e)}`, isError: true };
  }
}

// ─── Dispatcher ─────────────────────────────────────────────────────────────

export async function executeTool(
  name: string,
  input: Record<string, unknown>
): Promise<ToolResult> {
  console.log(`[tool] executing: ${name}`, JSON.stringify(input).slice(0, 200));

  // Route MCP-namespaced tools (e.g. "github__search_repositories")
  if (mcpManager.isMCPTool(name)) {
    return mcpManager.callTool(name, input);
  }

  switch (name) {
    case 'read_file':
      return readFile(input);
    case 'list_directory':
      return listDirectory(input);
    case 'grep_files':
      return grepFiles(input);
    case 'web_fetch':
      return webFetch(input);
    case 'write_file':
      return writeFile(input);
    case 'edit_file':
      return editFile(input);
    case 'run_command':
      return runCommand(input);
    default:
      return { content: `Unknown tool: ${name}`, isError: true };
  }
}
