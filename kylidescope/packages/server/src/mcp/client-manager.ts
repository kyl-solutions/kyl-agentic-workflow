/**
 * MCP Client Manager — spawns and manages external MCP servers as child processes.
 * Exposes their tools through the existing KYLIDESCOPE agentic loop.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MCPServerConfig {
  /** Unique ID for this server (e.g. "github", "filesystem", "git") */
  id: string;
  /** Command to spawn (e.g. "npx", "node", "uvx") */
  command: string;
  /** Args for the command */
  args: string[];
  /** Extra environment variables (merged with process.env) */
  env?: Record<string, string>;
  /** Whether to auto-connect on startup */
  enabled?: boolean;
}

interface MCPTool {
  name: string;
  description?: string;
  inputSchema: {
    type: 'object';
    properties?: Record<string, unknown>;
    required?: string[];
    [key: string]: unknown;
  };
}

interface ConnectedServer {
  config: MCPServerConfig;
  client: Client;
  transport: StdioClientTransport;
  tools: MCPTool[];
  connectedAt: string;
}

// ─── Manager ────────────────────────────────────────────────────────────────

export class MCPClientManager {
  private servers = new Map<string, ConnectedServer>();

  /**
   * Connect to an MCP server. Spawns the child process and discovers tools.
   * Returns the list of tool names discovered.
   */
  async connect(config: MCPServerConfig): Promise<string[]> {
    // Disconnect if already connected
    if (this.servers.has(config.id)) {
      await this.disconnect(config.id);
    }

    console.log(`[mcp] connecting to "${config.id}": ${config.command} ${config.args.join(' ')}`);

    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      env: {
        ...(process.env as Record<string, string>),
        ...(config.env || {}),
      },
    });

    const client = new Client({
      name: 'kylidescope',
      version: '1.0.0',
    });

    try {
      await client.connect(transport);
    } catch (e) {
      console.error(`[mcp] failed to connect to "${config.id}":`, e);
      throw new Error(`MCP connection failed for "${config.id}": ${e instanceof Error ? e.message : String(e)}`);
    }

    // Discover tools (with pagination support)
    const tools: MCPTool[] = [];
    try {
      let cursor: string | undefined;
      do {
        const result = await client.listTools({ cursor });
        tools.push(...(result.tools as MCPTool[]));
        cursor = result.nextCursor;
      } while (cursor);
    } catch (e) {
      console.warn(`[mcp] "${config.id}" tool discovery failed:`, e);
      // Still register the server — it may not have tools yet
    }

    this.servers.set(config.id, {
      config,
      client,
      transport,
      tools,
      connectedAt: new Date().toISOString(),
    });

    console.log(`[mcp] "${config.id}" connected — ${tools.length} tools: ${tools.map(t => t.name).join(', ')}`);
    return tools.map(t => t.name);
  }

  /**
   * Disconnect a server. Sends SIGTERM to the child process.
   */
  async disconnect(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    if (server) {
      console.log(`[mcp] disconnecting "${serverId}"`);
      try {
        await server.client.close();
      } catch (e) {
        console.warn(`[mcp] error closing "${serverId}":`, e);
      }
      this.servers.delete(serverId);
    }
  }

  /**
   * Disconnect all servers. Call on shutdown.
   */
  async disconnectAll(): Promise<void> {
    const ids = Array.from(this.servers.keys());
    for (const id of ids) {
      await this.disconnect(id);
    }
  }

  /**
   * Connect to multiple servers from a config array.
   * Connects in parallel; logs failures but doesn't throw.
   */
  async connectAll(configs: MCPServerConfig[]): Promise<void> {
    const enabled = configs.filter(c => c.enabled !== false);
    if (enabled.length === 0) return;

    console.log(`[mcp] connecting to ${enabled.length} server(s)...`);

    const results = await Promise.allSettled(
      enabled.map(c => this.connect(c))
    );

    for (let i = 0; i < results.length; i++) {
      if (results[i].status === 'rejected') {
        console.error(`[mcp] failed to connect "${enabled[i].id}":`, (results[i] as PromiseRejectedResult).reason);
      }
    }
  }

  /**
   * Get all MCP tools converted to Anthropic tool format.
   * Tool names are namespaced as "serverId__toolName" to avoid collisions.
   */
  getAnthropicTools(): Array<{
    name: string;
    description?: string;
    input_schema: Record<string, unknown>;
  }> {
    const tools: Array<{
      name: string;
      description?: string;
      input_schema: Record<string, unknown>;
    }> = [];

    for (const [serverId, server] of this.servers) {
      for (const tool of server.tools) {
        tools.push({
          name: `${serverId}__${tool.name}`,
          description: `[${serverId}] ${tool.description || tool.name}`,
          input_schema: tool.inputSchema, // camelCase → snake_case (same JSON Schema)
        });
      }
    }

    return tools;
  }

  /**
   * Call a namespaced MCP tool. Parses "serverId__toolName" and routes
   * to the correct server.
   */
  async callTool(
    namespacedName: string,
    args: Record<string, unknown>
  ): Promise<{ content: string; isError: boolean }> {
    const separatorIdx = namespacedName.indexOf('__');
    if (separatorIdx === -1) {
      return { content: `Invalid MCP tool name (missing namespace): ${namespacedName}`, isError: true };
    }

    const serverId = namespacedName.slice(0, separatorIdx);
    const toolName = namespacedName.slice(separatorIdx + 2);

    const server = this.servers.get(serverId);
    if (!server) {
      return { content: `MCP server not connected: ${serverId}`, isError: true };
    }

    console.log(`[mcp] calling ${serverId}/${toolName}`, JSON.stringify(args).slice(0, 200));

    try {
      const result = await server.client.callTool({
        name: toolName,
        arguments: args,
      });

      // Flatten MCP content blocks to a single string
      const textParts: string[] = [];
      if (Array.isArray(result.content)) {
        for (const block of result.content) {
          if (typeof block === 'object' && block !== null && 'type' in block) {
            if (block.type === 'text' && 'text' in block) {
              textParts.push(block.text as string);
            } else if (block.type === 'image') {
              textParts.push('[image content]');
            }
          }
        }
      }

      return {
        content: textParts.join('\n') || '(no text content)',
        isError: (result.isError as boolean) ?? false,
      };
    } catch (e) {
      console.error(`[mcp] tool call failed (${serverId}/${toolName}):`, e);
      return {
        content: `MCP tool error: ${e instanceof Error ? e.message : String(e)}`,
        isError: true,
      };
    }
  }

  /**
   * Check if a tool name is an MCP-namespaced tool.
   */
  isMCPTool(name: string): boolean {
    return name.includes('__');
  }

  /**
   * List connected servers with their tool counts.
   */
  listServers(): Array<{
    id: string;
    toolCount: number;
    tools: string[];
    connectedAt: string;
    enabled: boolean;
  }> {
    return Array.from(this.servers.values()).map(s => ({
      id: s.config.id,
      toolCount: s.tools.length,
      tools: s.tools.map(t => t.name),
      connectedAt: s.connectedAt,
      enabled: true,
    }));
  }

  /** Check if a specific server is connected */
  isConnected(serverId: string): boolean {
    return this.servers.has(serverId);
  }

  /** Get total tool count across all servers */
  get totalTools(): number {
    let count = 0;
    for (const server of this.servers.values()) {
      count += server.tools.length;
    }
    return count;
  }
}

// ─── Singleton ──────────────────────────────────────────────────────────────

export const mcpManager = new MCPClientManager();
