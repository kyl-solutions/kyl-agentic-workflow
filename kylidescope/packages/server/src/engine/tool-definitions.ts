import type Anthropic from '@anthropic-ai/sdk';
import { mcpManager } from '../mcp/client-manager';

/**
 * Tool definitions for the Anthropic API.
 * These are the tools Claude can invoke during the agentic loop.
 */

export type ToolDefinition = Anthropic.Tool;

export function getToolDefinitions(): ToolDefinition[] {
  return [
    {
      name: 'read_file',
      description:
        'Read the contents of a file at the given absolute path. ' +
        'Use this before answering questions about code or file contents. ' +
        'Returns the file contents as text. Max 1MB.',
      input_schema: {
        type: 'object' as const,
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to the file to read',
          },
        },
        required: ['path'],
      },
    },
    {
      name: 'list_directory',
      description:
        'List the files and directories at the given absolute path. ' +
        'Returns entries sorted with directories first, then files.',
      input_schema: {
        type: 'object' as const,
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to the directory to list',
          },
        },
        required: ['path'],
      },
    },
    {
      name: 'grep_files',
      description:
        'Search for a pattern in files under a directory. ' +
        'Returns matching lines with file paths and line numbers. ' +
        'Use this to find function definitions, imports, or specific code patterns.',
      input_schema: {
        type: 'object' as const,
        properties: {
          pattern: {
            type: 'string',
            description: 'The search pattern (grep basic regex)',
          },
          path: {
            type: 'string',
            description: 'Absolute path to the directory to search in',
          },
          include: {
            type: 'string',
            description: 'File glob pattern to include, e.g. "*.ts" or "*.py"',
          },
        },
        required: ['pattern', 'path'],
      },
    },
    {
      name: 'web_fetch',
      description:
        'Fetch the content of a URL. Returns the page text with HTML tags stripped. ' +
        'Use this when the user shares a link or asks about web content. Max 8KB returned.',
      input_schema: {
        type: 'object' as const,
        properties: {
          url: {
            type: 'string',
            description: 'The URL to fetch',
          },
        },
        required: ['url'],
      },
    },
    {
      name: 'write_file',
      description:
        'Write content to a file at the given absolute path. ' +
        'Creates the file if it does not exist. Overwrites if it does. ' +
        'Parent directories are created automatically. Max 1MB.',
      input_schema: {
        type: 'object' as const,
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to the file to write',
          },
          content: {
            type: 'string',
            description: 'The content to write to the file',
          },
        },
        required: ['path', 'content'],
      },
    },
    {
      name: 'edit_file',
      description:
        'Edit a file by replacing exact text matches. ' +
        'Provide old_text (the exact string to find) and new_text (the replacement). ' +
        'The old_text must match exactly one location in the file. ' +
        'If it matches zero or multiple locations, the edit fails — provide more surrounding context to disambiguate.',
      input_schema: {
        type: 'object' as const,
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to the file to edit',
          },
          old_text: {
            type: 'string',
            description: 'The exact text to find in the file (must be unique)',
          },
          new_text: {
            type: 'string',
            description: 'The replacement text',
          },
        },
        required: ['path', 'old_text', 'new_text'],
      },
    },
    {
      name: 'run_command',
      description:
        'Execute a shell command and return stdout + stderr. ' +
        'Use for git operations, running tests, builds, npm commands, etc. ' +
        'Default timeout is 30 seconds, max 120 seconds. ' +
        'The command runs in a bash shell.',
      input_schema: {
        type: 'object' as const,
        properties: {
          command: {
            type: 'string',
            description: 'The shell command to execute',
          },
          cwd: {
            type: 'string',
            description: 'Working directory for the command (absolute path, default: /Users/kylsolutions)',
          },
          timeout_ms: {
            type: 'number',
            description: 'Timeout in milliseconds (default: 30000, max: 120000)',
          },
        },
        required: ['command'],
      },
    },
  ];
}

/**
 * Get all tool definitions — built-in + MCP servers.
 * MCP tools are namespaced as "serverId__toolName".
 */
export function getAllToolDefinitions(): ToolDefinition[] {
  const builtIn = getToolDefinitions();
  const mcpTools = mcpManager.getAnthropicTools() as ToolDefinition[];
  return [...builtIn, ...mcpTools];
}
