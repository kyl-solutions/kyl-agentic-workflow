/**
 * KYLIDESCOPE MCP Server — exposes KYLIDESCOPE's tools and wire routing
 * to external MCP clients (Claude Desktop, Claude Code, Cursor, etc.).
 *
 * Run as: node dist/mcp-server.js (stdio transport)
 * Or import and start programmatically via startMCPServer().
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { executeTool } from '../engine/tool-executor';

export function createMCPServer(): Server {
  const server = new Server(
    {
      name: 'kylidescope',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // ─── List Tools ──────────────────────────────────────────────────────────

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'read_file',
          description:
            'Read the contents of a file at the given absolute path. Max 1MB.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              path: { type: 'string', description: 'Absolute path to the file' },
            },
            required: ['path'],
          },
        },
        {
          name: 'write_file',
          description:
            'Write content to a file. Creates parent directories automatically. Max 1MB.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              path: { type: 'string', description: 'Absolute path to the file' },
              content: { type: 'string', description: 'Content to write' },
            },
            required: ['path', 'content'],
          },
        },
        {
          name: 'edit_file',
          description:
            'Edit a file by exact text replacement. old_text must match uniquely.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              path: { type: 'string', description: 'Absolute path to the file' },
              old_text: { type: 'string', description: 'Exact text to find (must be unique)' },
              new_text: { type: 'string', description: 'Replacement text' },
            },
            required: ['path', 'old_text', 'new_text'],
          },
        },
        {
          name: 'list_directory',
          description: 'List files and directories at the given path.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              path: { type: 'string', description: 'Absolute path to the directory' },
            },
            required: ['path'],
          },
        },
        {
          name: 'grep_files',
          description:
            'Search for a pattern in files. Returns matching lines with paths and line numbers.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              pattern: { type: 'string', description: 'Search pattern (grep regex)' },
              path: { type: 'string', description: 'Directory to search in' },
              include: { type: 'string', description: 'File glob pattern (e.g. "*.ts")' },
            },
            required: ['pattern', 'path'],
          },
        },
        {
          name: 'run_command',
          description:
            'Execute a shell command. Returns stdout + stderr. Max 120s timeout.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              command: { type: 'string', description: 'Shell command to execute' },
              cwd: { type: 'string', description: 'Working directory (default: /Users/kylsolutions)' },
              timeout_ms: { type: 'number', description: 'Timeout in ms (default: 30000)' },
            },
            required: ['command'],
          },
        },
        {
          name: 'web_fetch',
          description: 'Fetch URL content with HTML stripped. Max 8KB.',
          inputSchema: {
            type: 'object' as const,
            properties: {
              url: { type: 'string', description: 'URL to fetch' },
            },
            required: ['url'],
          },
        },
      ],
    };
  });

  // ─── Call Tool ───────────────────────────────────────────────────────────

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const input = (args || {}) as Record<string, unknown>;

    const result = await executeTool(name, input);

    return {
      content: [
        {
          type: 'text' as const,
          text: result.content,
        },
      ],
      isError: result.isError,
    };
  });

  return server;
}

/**
 * Start the MCP server on stdio transport.
 * Used when running as a standalone process.
 */
export async function startMCPServer(): Promise<void> {
  const server = createMCPServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[kylidescope-mcp] Server started on stdio');
}
