#!/usr/bin/env node
/**
 * KYLIDESCOPE MCP Server — standalone entry point.
 *
 * Usage:
 *   npx tsx src/mcp-entry.ts
 *
 * Add to Claude Desktop config (~/.config/claude/claude_desktop_config.json):
 * {
 *   "mcpServers": {
 *     "kylidescope": {
 *       "command": "npx",
 *       "args": ["tsx", "/path/to/kylidescope/packages/server/src/mcp-entry.ts"]
 *     }
 *   }
 * }
 */

import { startMCPServer } from './mcp/server';

startMCPServer().catch((e) => {
  console.error('[kylidescope-mcp] Fatal error:', e);
  process.exit(1);
});
