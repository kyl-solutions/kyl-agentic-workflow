import express from 'express';
import cors from 'cors';
import http from 'http';
import { env } from './config';
import { registry } from './providers/registry';
import { inferRouter } from './routes/infer';
import { agentRouter } from './routes/agent';
import { chatRouter } from './routes/chat';
import { configRouter } from './routes/config';
import { healthRouter } from './routes/health';
import { fsRouter } from './routes/fs';
import { setupTerminalWs } from './terminal';

// Initialize provider registry
registry.init();

const app = express();
app.use(cors());
app.use(express.json());

// Routes
app.use('/api', inferRouter);
app.use('/api', agentRouter);
app.use('/api', chatRouter);
app.use('/api', configRouter);
app.use('/api', healthRouter);
app.use('/api', fsRouter);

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
