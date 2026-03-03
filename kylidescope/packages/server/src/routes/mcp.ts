/**
 * MCP server management routes.
 * CRUD for MCP server configs + connect/disconnect control.
 */

import { Router } from 'express';
import { loadConfig, saveConfig } from '../config';
import type { MCPServerEntry } from '../config';
import { mcpManager } from '../mcp/client-manager';

export const mcpRouter = Router();

// ─── GET /mcp/servers — List configured + connected servers ─────────────────

mcpRouter.get('/mcp/servers', (_req, res) => {
  const config = loadConfig();
  const connected = mcpManager.listServers();
  const connectedMap = new Map(connected.map(s => [s.id, s]));

  const servers = (config.mcpServers || []).map(s => ({
    ...s,
    connected: connectedMap.has(s.id),
    tools: connectedMap.get(s.id)?.tools || [],
    toolCount: connectedMap.get(s.id)?.toolCount || 0,
  }));

  res.json({
    servers,
    totalConnected: connected.length,
    totalTools: mcpManager.totalTools,
  });
});

// ─── POST /mcp/servers — Add a new MCP server config ────────────────────────

mcpRouter.post('/mcp/servers', async (req, res) => {
  const { id, command, args, env, enabled } = req.body as MCPServerEntry;

  if (!id || !command) {
    res.status(400).json({ error: 'id and command are required' });
    return;
  }

  const config = loadConfig();
  if (!config.mcpServers) config.mcpServers = [];

  // Replace if exists, otherwise append
  const idx = config.mcpServers.findIndex(s => s.id === id);
  const entry: MCPServerEntry = {
    id,
    command,
    args: args || [],
    env: env || {},
    enabled: enabled !== false,
  };

  if (idx >= 0) {
    config.mcpServers[idx] = entry;
  } else {
    config.mcpServers.push(entry);
  }

  saveConfig(config);

  // Auto-connect if enabled
  if (entry.enabled) {
    try {
      const tools = await mcpManager.connect(entry);
      res.json({ ok: true, id, connected: true, tools });
    } catch (e) {
      res.json({ ok: true, id, connected: false, error: String(e) });
    }
  } else {
    res.json({ ok: true, id, connected: false });
  }
});

// ─── POST /mcp/servers/:id/connect — Connect to a configured server ─────────

mcpRouter.post('/mcp/servers/:id/connect', async (req, res) => {
  const { id } = req.params;
  const config = loadConfig();
  const entry = (config.mcpServers || []).find(s => s.id === id);

  if (!entry) {
    res.status(404).json({ error: `MCP server "${id}" not found in config` });
    return;
  }

  try {
    const tools = await mcpManager.connect(entry);
    res.json({ ok: true, id, tools });
  } catch (e) {
    res.status(500).json({ error: `Failed to connect: ${e instanceof Error ? e.message : String(e)}` });
  }
});

// ─── POST /mcp/servers/:id/disconnect — Disconnect a running server ─────────

mcpRouter.post('/mcp/servers/:id/disconnect', async (req, res) => {
  const { id } = req.params;
  await mcpManager.disconnect(id);
  res.json({ ok: true, id, connected: false });
});

// ─── DELETE /mcp/servers/:id — Remove server config and disconnect ───────────

mcpRouter.delete('/mcp/servers/:id', async (req, res) => {
  const { id } = req.params;

  // Disconnect if running
  await mcpManager.disconnect(id);

  // Remove from config
  const config = loadConfig();
  config.mcpServers = (config.mcpServers || []).filter(s => s.id !== id);
  saveConfig(config);

  res.json({ ok: true, id, deleted: true });
});

// ─── GET /mcp/tools — List all available MCP tools (across all servers) ──────

mcpRouter.get('/mcp/tools', (_req, res) => {
  const servers = mcpManager.listServers();
  const tools = servers.flatMap(s =>
    s.tools.map(t => ({
      name: `${s.id}__${t}`,
      server: s.id,
      tool: t,
    }))
  );

  res.json({ tools, count: tools.length });
});
