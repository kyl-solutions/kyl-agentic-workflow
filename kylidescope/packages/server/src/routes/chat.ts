import { Router } from 'express';
import { routeChat } from '../engine/wire-router';
import type { ChatMessage } from '../providers/types';

export const chatRouter = Router();

// POST /api/chat — SSE streaming chat routed through wires
chatRouter.post('/chat', async (req, res) => {
  const { machineId, messages, wires, options } = req.body as {
    machineId: string;
    messages: ChatMessage[];
    wires: Array<{ id: string; fromPortId: string; toPortId: string; signalType: string }>;
    options?: { maxTokens?: number; temperature?: number; systemPrompt?: string };
  };

  if (!machineId || !messages?.length || !wires) {
    res.status(400).json({ error: 'machineId, messages, and wires are required' });
    return;
  }

  // SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  try {
    const stream = routeChat(machineId, wires, messages, options);

    for await (const token of stream) {
      res.write(`data: ${JSON.stringify({ token })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (e) {
    const errorMsg = e instanceof Error ? e.message : String(e);
    res.write(`data: ${JSON.stringify({ error: errorMsg })}\n\n`);
    res.end();
  }
});
