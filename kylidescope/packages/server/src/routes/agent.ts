import { Router, type Request, type Response } from 'express';
import { analyzePipeline } from '../analyzer';
import type { PipelineNode } from '../engine/pipeline';
import fs from 'fs';
import path from 'path';

const router = Router();

interface AgentLogEntry {
  time: string;
  action: string;
  pipeline?: PipelineNode[];
  input?: unknown;
  entry?: string;
  text?: string;
  analysis: ReturnType<typeof analyzePipeline>;
}

const agentLogPath = path.join(process.cwd(), 'agent.log');
const agentState: { latest: ReturnType<typeof analyzePipeline> | null; history: AgentLogEntry[] } = {
  latest: null,
  history: [],
};

// Load persisted log
try {
  if (fs.existsSync(agentLogPath)) {
    const lines = fs.readFileSync(agentLogPath, 'utf8').split(/\r?\n/).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        agentState.history.push(JSON.parse(lines[i]));
      } catch { /* skip malformed */ }
    }
    agentState.latest = agentState.history[0]?.analysis || null;
  }
} catch { /* fresh start */ }

router.post('/agent/log', (req: Request, res: Response) => {
  const { pipeline, input, entry, action } = req.body;
  const ts = new Date().toISOString();
  const p: PipelineNode[] = Array.isArray(pipeline) ? pipeline : [];
  const analysis = analyzePipeline(p);
  const entryObj: AgentLogEntry = { time: ts, action: action || 'edit', pipeline: p, input, entry, analysis };

  agentState.latest = analysis;
  agentState.history.unshift(entryObj);
  if (agentState.history.length > 200) agentState.history.length = 200;

  try { fs.appendFileSync(agentLogPath, JSON.stringify(entryObj) + '\n'); } catch { /* continue */ }
  res.json({ ok: true, analysis });
});

router.get('/agent/status', (_req: Request, res: Response) => {
  res.json(agentState);
});

router.post('/agent/message', (req: Request, res: Response) => {
  const { text, pipeline } = req.body;
  const ts = new Date().toISOString();
  const p: PipelineNode[] = Array.isArray(pipeline) ? pipeline : [];
  const analysis = analyzePipeline(p);
  const entryObj: AgentLogEntry = { time: ts, action: 'message', text, analysis };

  agentState.latest = analysis;
  agentState.history.unshift(entryObj);
  if (agentState.history.length > 200) agentState.history.length = 200;

  try { fs.appendFileSync(agentLogPath, JSON.stringify(entryObj) + '\n'); } catch { /* continue */ }

  // Rule-based action generator
  const actions: Array<{ type: string; node?: Record<string, unknown>; connectTo?: string }> = [];
  const normalized = String(text || '').trim().toLowerCase();

  const addMatch = normalized.match(/^add\s+(control|compute)\s*(\w+)?/);
  if (addMatch) {
    const role = addMatch[1];
    const op = addMatch[2] || undefined;
    const node: Record<string, unknown> = { role };
    if (op) node.op = op;
    actions.push({ type: 'add_node', node });
  }

  const reply = actions.length
    ? `Action: ${actions.map(a => a.type).join(', ')}`
    : `Agent received: ${text || ''}`;

  res.json({ reply, analysis, actions });
});

export { router as agentRouter };
