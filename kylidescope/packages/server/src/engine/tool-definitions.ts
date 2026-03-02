import type Anthropic from '@anthropic-ai/sdk';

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
  ];
}
