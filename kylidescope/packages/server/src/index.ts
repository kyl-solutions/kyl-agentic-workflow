import express from 'express';
import cors from 'cors';
import http from 'http';
import { env, loadConfig } from './config';
import { registry } from './providers/registry';
import { inferRouter } from './routes/infer';
import { agentRouter } from './routes/agent';
import { chatRouter } from './routes/chat';
import { configRouter } from './routes/config';
import { healthRouter } from './routes/health';
import { fsRouter } from './routes/fs';
import { relayRouter } from './routes/relay';
import { mcpRouter } from './routes/mcp';
import { setupTerminalWs } from './terminal';
import { loadSessions } from './relay/session-store';
import { mcpManager } from './mcp/client-manager';

// Initialize provider registry
registry.init();

// Load relay sessions from disk
loadSessions();

// Connect to configured MCP servers
const config = loadConfig();
if (config.mcpServers && config.mcpServers.length > 0) {
  mcpManager.connectAll(config.mcpServers).catch(e => {
    console.error('[mcp] startup connection error:', e);
  });
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

// Routes
app.use('/api', inferRouter);
app.use('/api', agentRouter);
app.use('/api', chatRouter);
app.use('/api', configRouter);
app.use('/api', healthRouter);
app.use('/api', fsRouter);
app.use('/api', relayRouter);
app.use('/api', mcpRouter);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kylidescope-server', uptime: process.uptime() });
});

// Create HTTP server (needed for WebSocket attachment)
const server = http.createServer(app);

// Attach PTY terminal WebSocket
setupTerminalWs(server);

server.listen(env.PORT, () => {
  console.log(`KYLIDESCOPE server listening on http://localhost:${env.PORT}`);
});

// Graceful shutdown — disconnect MCP servers
for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    console.log(`\n[shutdown] ${sig} received, disconnecting MCP servers...`);
    await mcpManager.disconnectAll();
    process.exit(0);
  });
}
