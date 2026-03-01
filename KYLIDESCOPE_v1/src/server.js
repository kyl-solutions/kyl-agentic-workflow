const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const analyzer = require('./agent_analyzer');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

// Agent state (in-memory summary + persisted log)
const agentLogPath = path.join(__dirname, 'agent.log');
const agentState = { latest: null, history: [] };

// load persisted log if present
try {
  if (fs.existsSync(agentLogPath)) {
    const lines = fs.readFileSync(agentLogPath, 'utf8').split(/\r?\n/).filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const obj = JSON.parse(lines[i]);
        agentState.history.push(obj);
      } catch (e) { /* ignore */ }
    }
    agentState.latest = agentState.history[0] || null;
  }
} catch (e) {
  console.warn('Could not load agent.log', e && e.message);
}

/*
 Pipeline structure (example):
 {
   input: "hello",
   pipeline: [
     { id: 'n1', role: 'control', next: 'n2' },
     { id: 'n2', role: 'compute', op: 'uppercase', next: 'n3' },
     { id: 'n3', role: 'compute', op: 'reverse' }
   ],
   entry: 'n1'
 }

 Control nodes can orchestrate routing (e.g. set routeTo)
 Compute nodes perform simple ops (simulated compute hardware/service).
*/

function runComputeNode(node, data) {
  const op = node.op || 'noop';
  switch (op) {
    case 'uppercase':
      return String(data).toUpperCase();
    case 'reverse':
      return String(data).split('').reverse().join('');
    case 'increment': {
      const n = Number(data);
      return isNaN(n) ? data : n + (node.by || 1);
    }
    default:
      return data;
  }
}

app.post('/api/infer', async (req, res) => {
  const { input, pipeline, entry } = req.body;
  if (!pipeline || !Array.isArray(pipeline)) return res.status(400).json({ error: 'pipeline required (array)' });
  const map = {};
  pipeline.forEach(n => map[n.id] = n);
  const trace = [];
  let currentId = entry || (pipeline[0] && pipeline[0].id);
  let data = input;
  const visited = new Set();
  while (currentId) {
    if (visited.has(currentId)) { trace.push({ id: currentId, note: 'loop-detected' }); break; }
    visited.add(currentId);
    const node = map[currentId];
    if (!node) { trace.push({ id: currentId, note: 'missing-node' }); break; }
    if (node.role === 'control') {
      trace.push({ id: node.id, role: 'control', action: 'orchestrate', data });
      // control node can change routing via routeTo, otherwise follow next
      if (node.routeTo) currentId = node.routeTo;
      else currentId = node.next;
      continue;
    } else {
      trace.push({ id: node.id, role: 'compute', op: node.op, before: data });
      data = runComputeNode(node, data);
      trace.push({ id: node.id, role: 'compute', after: data });
      currentId = node.next;
    }
  }
  res.json({ output: data, trace });
});

// Agent endpoints: log pipeline edits / runs and return analysis
app.post('/api/agent/log', async (req, res) => {
  try {
    const { pipeline, input, entry, action } = req.body;
    const ts = new Date().toISOString();
    const p = Array.isArray(pipeline) ? pipeline : [];
    const analysis = analyzer.analyzePipeline(p);
    const entryObj = { time: ts, action: action || 'edit', pipeline: p, input: input || null, entry: entry || null, analysis };
    agentState.latest = analysis;
    agentState.history.unshift(entryObj);
    // keep history short
    if (agentState.history.length > 200) agentState.history.length = 200;
    try { fs.appendFileSync(agentLogPath, JSON.stringify(entryObj) + '\n'); } catch (e) { /* continue */ }
    return res.json({ ok: true, analysis });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

app.get('/api/agent/status', (req, res) => {
  res.json(agentState);
});

// Simple chat endpoint — accepts user message and returns agent reply + optional actions
app.post('/api/agent/message', (req, res) => {
  try {
    const { text, pipeline } = req.body;
    const ts = new Date().toISOString();
    const analysis = analyzer.analyzePipeline(Array.isArray(pipeline) ? pipeline : []);
    const entryObj = { time: ts, action: 'message', text, analysis };
    agentState.latest = analysis;
    agentState.history.unshift(entryObj);
    if (agentState.history.length > 200) agentState.history.length = 200;
    try { fs.appendFileSync(agentLogPath, JSON.stringify(entryObj) + '\n'); } catch (e) { /* continue */ }

    // Very small rule-based action generator
    const actions = [];
    const normalized = String(text || '').trim().toLowerCase();
    // add node: "add compute uppercase"
    const addMatch = normalized.match(/^add\s+(control|compute)\s*(\w+)?/);
    if (addMatch) {
      const role = addMatch[1];
      const op = addMatch[2] || undefined;
      const node = { role };
      if (op) node.op = op;
      actions.push({ type: 'add_node', node });
    }

    const reply = actions.length ? `Action: ${actions.map(a => a.type).join(', ')}` : `Agent received: ${text || ''}`;
    return res.json({ reply, analysis, actions });
  } catch (err) {
    return res.status(500).json({ error: String(err) });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log('KYLIDESCOPE v1 listening on', port));
