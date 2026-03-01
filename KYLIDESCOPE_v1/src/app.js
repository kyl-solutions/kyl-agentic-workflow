const pipelineEl = document.getElementById('pipeline');
const inputEl = document.getElementById('input');
const entryEl = document.getElementById('entry');
const runBtn = document.getElementById('run');
const outputEl = document.getElementById('output');
const traceEl = document.getElementById('trace');
const sampleEl = document.getElementById('sample');

const samplePipeline = {
  input: 'hello',
  pipeline: [
    { id: 'n1', role: 'control', next: 'n2' },
    { id: 'n2', role: 'compute', op: 'uppercase', next: 'n3' },
    { id: 'n3', role: 'compute', op: 'reverse' }
  ],
  entry: 'n1'
};

pipelineEl.value = JSON.stringify(samplePipeline.pipeline, null, 2);
sampleEl.textContent = JSON.stringify(samplePipeline, null, 2);

const agentEl = document.getElementById('agent');
const agentLogEl = document.getElementById('agentLog');
const canvas = document.getElementById('canvas');
const connections = document.getElementById('connections');
const chatEl = document.getElementById('chat');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChat');

let nodeCounter = 1;
const nodes = [];
let connectMode = false;
let connectFrom = null;

function createNodeEl(node) {
  const el = document.createElement('div');
  el.className = 'node';
  el.style.position = 'absolute';
  el.style.left = (node.x || 20) + 'px';
  el.style.top = (node.y || 20) + 'px';
  el.style.width = '140px';
  el.style.padding = '8px';
  el.style.background = '#fff';
  el.style.border = '1px solid #ddd';
  el.style.borderRadius = '6px';
  el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
  el.dataset.id = node.id;
  el.innerHTML = `<strong>${node.id}</strong><div style="font-size:12px">${node.role}${node.op?': '+node.op:''}</div>`;
  // click to select for connect
  el.addEventListener('click', (e) => { e.stopPropagation(); if (connectMode) { if (!connectFrom) { connectFrom = node; el.style.outline='2px solid #4f46e5'; } else if (connectFrom.id !== node.id) { connectFrom.next = node.id; connectFrom = null; render(); updatePipelineFromNodes(); pipelineChanged(); } }
  else { /* noop */ } });
  // drag
  let dragging = false, ox=0, oy=0;
  el.addEventListener('mousedown', (e) => { dragging=true; ox=e.clientX; oy=e.clientY; el.style.cursor='grabbing'; e.stopPropagation(); });
  window.addEventListener('mousemove', (e) => { if (!dragging) return; const dx=e.clientX-ox, dy=e.clientY-oy; ox=e.clientX; oy=e.clientY; node.x = (node.x||0)+dx; node.y = (node.y||0)+dy; el.style.left = node.x+'px'; el.style.top = node.y+'px'; drawConnections(); });
  window.addEventListener('mouseup', ()=>{ if (dragging) { dragging=false; el.style.cursor='grab'; updatePipelineFromNodes(); pipelineChanged(); } });
  return el;
}

function render() {
  canvas.innerHTML='';
  nodes.forEach(n => { const el = createNodeEl(n); canvas.appendChild(el); });
  drawConnections();
}

function drawConnections() {
  const w = connections.clientWidth; const h = connections.clientHeight;
  connections.innerHTML = '';
  nodes.forEach(n => {
    if (n.next) {
      const a = nodes.find(x => x.id === n.id);
      const b = nodes.find(x => x.id === n.next);
      if (!a||!b) return;
      const ax = (a.x||20)+70; const ay = (a.y||20)+28;
      const bx = (b.x||20)+10; const by = (b.y||20)+28;
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d', `M ${ax} ${ay} C ${ax+40} ${ay} ${bx-40} ${by} ${bx} ${by}`);
      path.setAttribute('stroke','#4f46e5'); path.setAttribute('fill','none'); path.setAttribute('stroke-width','2');
      connections.appendChild(path);
    }
  });
}

function addNodeFromTemplate(template) {
  const id = `v${nodeCounter++}`;
  const node = Object.assign({ id, x: 20 + (nodes.length*20)%200, y: 20 + (nodes.length*40)%160 }, JSON.parse(JSON.stringify(template)));
  node.id = id;
  nodes.push(node);
  render(); updatePipelineFromNodes(); pipelineChanged();
}

function updatePipelineFromNodes() {
  const p = nodes.map(n => {
    const copy = { id: n.id, role: n.role };
    if (n.op) copy.op = n.op;
    if (n.next) copy.next = n.next;
    return copy;
  });
  pipelineEl.value = JSON.stringify(p, null, 2);
}

function pipelineChanged() { // notify agent
  let p; try { p = JSON.parse(pipelineEl.value); } catch(e){ return; }
  debouncedAgent();
}

function appendChatMessage(who, text) {
  const d = document.createElement('div');
  d.style.margin = '6px 0';
  d.style.padding = '6px';
  if (who === 'user') { d.style.textAlign='right'; d.style.color='#d1fae5'; }
  d.textContent = (who === 'user' ? 'You: ' : 'Agent: ') + text;
  chatEl.appendChild(d);
  chatEl.scrollTop = chatEl.scrollHeight;
}

sendChatBtn.addEventListener('click', async () => {
  const text = chatInput.value.trim(); if (!text) return; appendChatMessage('user', text); chatInput.value='';
  try {
    const p = (() => { try { return JSON.parse(pipelineEl.value); } catch(e){ return []; } })();
    const res = await fetch('/api/agent/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, pipeline: p }) });
    const j = await res.json();
    appendChatMessage('agent', j.reply || '');
    if (j.actions && Array.isArray(j.actions)) {
      j.actions.forEach(a => {
        if (a.type === 'add_node') addNodeFromTemplate(a.node);
      });
    }
    if (j.analysis) { agentEl.textContent = JSON.stringify(j.analysis, null, 2); }
  } catch (err) {
    appendChatMessage('agent', 'Error: ' + err.message);
  }
});

chatInput.addEventListener('keydown', (e)=>{ if (e.key === 'Enter') sendChatBtn.click(); });

// build UI buttons on left rack items for add
document.querySelectorAll('.left .rack-item').forEach(el => {
  el.style.cursor='pointer';
  el.addEventListener('dblclick', () => {
    const text = el.textContent.toLowerCase();
    if (text.includes('control')) addNodeFromTemplate({ role: 'control' });
    else if (text.includes('uppercase')) addNodeFromTemplate({ role: 'compute', op: 'uppercase' });
    else if (text.includes('reverse')) addNodeFromTemplate({ role: 'compute', op: 'reverse' });
    else if (text.includes('increment')) addNodeFromTemplate({ role: 'compute', op: 'increment' });
  });
});

// click canvas to cancel connect
canvas.addEventListener('click', ()=>{ connectFrom=null; connectMode=false; });

// small control toggles
const ctrlBar = document.createElement('div'); ctrlBar.style.margin='8px 0';
const connBtn = document.createElement('button'); connBtn.textContent='Connect Mode'; connBtn.addEventListener('click', ()=>{ connectMode = !connectMode; connBtn.style.background = connectMode ? '#4f46e5' : ''; });
const clearBtn = document.createElement('button'); clearBtn.textContent='Clear Nodes'; clearBtn.addEventListener('click', ()=>{ nodes.length=0; render(); pipelineEl.value='[]'; debouncedAgent(); });
ctrlBar.appendChild(connBtn); ctrlBar.appendChild(clearBtn);
pipelineEl.parentNode.insertBefore(ctrlBar, pipelineEl);


// Debounce helper
function debounce(fn, wait = 300) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
}

async function sendAgentLog(pipeline, input, entry, action = 'edit') {
  try {
    const res = await fetch('/api/agent/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pipeline, input, entry, action }) });
    const j = await res.json();
    if (j.analysis) {
      agentEl.textContent = JSON.stringify(j.analysis, null, 2);
      // fetch status to show history
      fetch('/api/agent/status').then(r => r.json()).then(s => { agentLogEl.textContent = JSON.stringify(s.history.slice(0,10), null, 2); }).catch(()=>{});
    }
  } catch (err) {
    agentEl.textContent = 'Agent request failed: ' + err.message;
  }
}

const debouncedAgent = debounce(() => {
  let pipeline;
  try { pipeline = JSON.parse(pipelineEl.value); } catch (e) { return; }
  sendAgentLog(pipeline, inputEl.value, entryEl.value, 'edit');
}, 800);

pipelineEl.addEventListener('input', debouncedAgent);

// Poll agent status occasionally to update UI
setInterval(() => {
  fetch('/api/agent/status').then(r => r.json()).then(s => { if (s.latest) agentEl.textContent = JSON.stringify(s.latest, null, 2); if (s.history) agentLogEl.textContent = JSON.stringify(s.history.slice(0,8), null, 2); }).catch(()=>{});
}, 3000);

runBtn.addEventListener('click', async () => {
  let pipeline;
  try {
    pipeline = JSON.parse(pipelineEl.value);
    if (!Array.isArray(pipeline)) throw new Error('pipeline must be an array');
  } catch (e) {
    traceEl.textContent = 'Invalid pipeline JSON: ' + e.message;
    return;
  }
  const body = { input: inputEl.value, pipeline, entry: entryEl.value };
  traceEl.textContent = 'Running...';
  try {
    const res = await fetch('/api/infer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json();
    outputEl.textContent = String(j.output);
    traceEl.textContent = JSON.stringify(j.trace, null, 2);
    // notify agent that a run occurred
    sendAgentLog(pipeline, inputEl.value, entryEl.value, 'run');
  } catch (err) {
    traceEl.textContent = 'Request failed: ' + err.message;
  }
});
