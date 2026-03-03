import { useState, useRef, useEffect } from 'react';
import { useAgentStore } from '@/store/agent';
import { usePipelineStore } from '@/store/pipeline';
import { useUIStore } from '@/store/ui';
import { useInfraStore } from '@/store/infrastructure';
import { getConfig, saveApiKey } from '@/lib/api';
import { XTerminal } from './XTerminal';
import { FileTree } from './FileTree';
import { CodeViewer } from './CodeViewer';
import { WirePresets } from './WirePresets';

type WorkspaceTab = 'chat' | 'terminal' | 'files' | 'pipeline' | 'settings';

export function Workspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');

  return (
    <div className="flex-1 flex flex-col bg-rack-surface">
      {/* Tab bar */}
      <div className="flex border-b border-white/[0.04] shrink-0">
        {(['chat', 'terminal', 'files', 'pipeline', 'settings'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-[10px] font-mono tracking-wider transition-colors ${
              activeTab === tab
                ? 'text-signal-data border-b border-signal-data bg-signal-data/[0.03]'
                : 'text-signal-data/30 hover:text-signal-data/50'
            }`}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'chat' && <ChatPanel />}
        {activeTab === 'terminal' && <XTerminal />}
        {activeTab === 'files' && <FilesPanel />}
        {activeTab === 'pipeline' && <PipelinePanel />}
        {activeTab === 'settings' && <SettingsPanel />}
      </div>
    </div>
  );
}

function ChatPanel() {
  const { messages, isSending, sendWiredChat, activeWireId } = useAgentStore();
  const { selectedMachineId, wires, machines } = useInfraStore();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Default to first machine if none selected
  const machineId = selectedMachineId || machines[0]?.id || 'my-mac';
  const machine = machines.find(m => m.id === machineId);

  // Check if this machine has a wire to any model
  const hasWire = wires.some(w => w.fromPortId.startsWith(machineId + ':'));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    const text = input.trim();
    if (!text || isSending) return;
    setInput('');
    sendWiredChat(text, machineId, wires);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Machine context bar */}
      <div className="px-4 py-1.5 border-b border-white/[0.04] flex items-center gap-2">
        <span className="text-[8px] font-mono text-signal-data/30">ROUTING VIA</span>
        <span className="text-[9px] font-mono text-signal-data/70 font-bold">{machine?.name || machineId}</span>
        {!hasWire && (
          <span className="text-[8px] font-mono text-signal-error/60 ml-auto">NO WIRE — flip to back to connect</span>
        )}
        {activeWireId && (
          <span className="text-[8px] font-mono text-signal-trigger/70 ml-auto animate-pulse">STREAMING...</span>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-signal-data/15 text-sm font-mono mb-1" style={{ textShadow: '0 0 30px rgba(102, 224, 160, 0.1)' }}>KYLIDESCOPE</div>
              <div className="text-signal-data/10 text-xs font-mono">
                Wire machines to models, then chat here to orchestrate
              </div>
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-xs font-mono whitespace-pre-wrap ${
              msg.role === 'user'
                ? 'bg-signal-data/8 text-signal-data/70 border border-signal-data/10'
                : 'bg-signal-trigger/5 text-signal-trigger/80 border border-signal-trigger/10'
            }`}>
              <div className="text-[8px] text-signal-data/20 mb-1">
                {msg.role === 'user' ? 'YOU' : 'MODEL'} · {new Date(msg.timestamp).toLocaleTimeString()}
              </div>
              {/* Thinking indicator */}
              {msg.thinking && !msg.text && (
                <div className="text-[9px] text-signal-data/30 animate-pulse">{msg.thinking}</div>
              )}
              {/* Tool execution events */}
              {msg.toolEvents && msg.toolEvents.length > 0 && (
                <div className="mb-2 space-y-1">
                  {msg.toolEvents.map((evt, j) => (
                    <div key={j} className={`text-[9px] rounded px-2 py-1 ${
                      evt.type === 'tool_use'
                        ? 'bg-signal-data/8 text-signal-data/50 border border-signal-data/10'
                        : evt.is_error
                          ? 'bg-signal-error/8 text-signal-error/60 border border-signal-error/10'
                          : 'bg-signal-trigger/8 text-signal-trigger/50 border border-signal-trigger/10'
                    }`}>
                      {evt.type === 'tool_use' ? (
                        <div>
                          <span className="text-signal-data/40">TOOL</span>{' '}
                          <span className="text-signal-data/70 font-bold">{evt.name}</span>
                          {evt.input && Object.keys(evt.input).length > 0 && (
                            <div className="mt-0.5 text-[8px] text-signal-data/30 truncate max-w-full">
                              {JSON.stringify(evt.input).slice(0, 200)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span className="text-signal-trigger/40">{evt.is_error ? 'ERROR' : 'RESULT'}</span>{' '}
                          <span className="font-bold">{evt.name}</span>
                          {evt.content && (
                            <pre className="mt-0.5 text-[8px] max-h-24 overflow-y-auto whitespace-pre-wrap opacity-70">
                              {evt.content.slice(0, 500)}{evt.content.length > 500 ? '...' : ''}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {/* Message text */}
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <div className="px-4 py-3 border-t border-white/[0.04]">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            placeholder={hasWire ? 'Ask the model...' : 'Wire a machine to a model first...'}
            disabled={!hasWire}
            className="flex-1 bg-rack-body border border-signal-data/10 rounded-lg px-3 py-2 text-sm font-mono text-signal-data/80 placeholder:text-signal-data/20 focus:outline-none focus:border-signal-data/30 disabled:opacity-30"
          />
          <button
            onClick={send}
            disabled={isSending || !hasWire}
            className="px-4 py-2 text-xs font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded-lg border border-signal-data/20 hover:bg-signal-data/20 transition-colors disabled:opacity-40"
          >
            {isSending ? '...' : 'SEND'}
          </button>
        </div>
      </div>
    </div>
  );
}

function FilesPanel() {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [projectCollapsed, setProjectCollapsed] = useState(false);
  const [devEnvCollapsed, setDevEnvCollapsed] = useState(false);

  const handlePathCopy = (path: string) => {
    setCopiedPath(path);
    setTimeout(() => setCopiedPath(null), 2000);
  };

  const devEnvRoot = '/Users/kylsolutions/Developer/kyl-solutions';

  return (
    <div className="h-full flex">
      {/* Split file trees */}
      <div className="w-[240px] shrink-0 border-r border-white/[0.04] flex flex-col overflow-hidden">
        {/* Top: Project tree */}
        <div className={`${projectCollapsed ? 'shrink-0' : 'flex-1 min-h-0'} border-b border-white/[0.04] flex flex-col overflow-hidden transition-all`}>
          <button
            onClick={() => setProjectCollapsed(!projectCollapsed)}
            className="px-3 py-1.5 flex items-center gap-2 shrink-0 hover:bg-signal-data/[0.03] transition-colors"
          >
            <span className="text-[9px] text-signal-data/30">{projectCollapsed ? '▸' : '▾'}</span>
            <span className="text-[8px] font-mono font-bold text-signal-data/40 tracking-widest">PROJECT</span>
          </button>
          {!projectCollapsed && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <FileTree
                onFileSelect={setSelectedFile}
                selectedFile={selectedFile}
                onPathCopy={handlePathCopy}
              />
            </div>
          )}
        </div>
        {/* Bottom: Dev environment */}
        <div className={`${devEnvCollapsed ? 'shrink-0' : 'flex-1 min-h-0'} flex flex-col overflow-hidden transition-all`}>
          <button
            onClick={() => setDevEnvCollapsed(!devEnvCollapsed)}
            className="px-3 py-1.5 flex items-center gap-2 shrink-0 hover:bg-signal-data/[0.03] transition-colors"
          >
            <span className="text-[9px] text-signal-data/30">{devEnvCollapsed ? '▸' : '▾'}</span>
            <span className="text-[8px] font-mono font-bold text-signal-data/40 tracking-widest">DEV ENV</span>
          </button>
          {!devEnvCollapsed && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <FileTree
                rootPath={devEnvRoot}
                onFileSelect={setSelectedFile}
                selectedFile={selectedFile}
                onPathCopy={handlePathCopy}
              />
            </div>
          )}
        </div>
      </div>

      {/* Code viewer + path bar */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedFile && (
          <div className="px-3 py-1 border-b border-white/[0.04] flex items-center gap-2 shrink-0 bg-rack-body/50">
            <button
              onClick={() => {
                const formatted = `@${selectedFile}`;
                navigator.clipboard.writeText(formatted);
                handlePathCopy(formatted);
              }}
              className="text-[8px] font-mono text-signal-data/25 hover:text-signal-data/60 transition-colors"
              title="Copy @path for prompting"
            >
              @
            </button>
            <span className="text-[9px] font-mono text-signal-data/35 truncate">{selectedFile}</span>
            {copiedPath && (
              <span className="text-[8px] font-mono text-signal-trigger/70 ml-auto shrink-0 animate-pulse">
                {copiedPath}
              </span>
            )}
          </div>
        )}
        <div className="flex-1 overflow-hidden">
          <CodeViewer filePath={selectedFile} />
        </div>
      </div>
    </div>
  );
}

function SettingsPanel() {
  const [anthropicKey, setAnthropicKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [lmStudioUrl, setLmStudioUrl] = useState('');
  const [creativeUrl, setCreativeUrl] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getConfig().then(config => {
      if (config.hasAnthropicKey) setAnthropicKey('••••••••');
      if (config.hasOpenAIKey) setOpenaiKey('••••••••');
      setLmStudioUrl(config.lmStudioUrl || '');
      setCreativeUrl(config.creativeNodeUrl || '');
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  const save = async (key: string, value: string) => {
    setSaving(key);
    try {
      await saveApiKey(key, value);
    } catch {
      // Silent
    }
    setSaving(null);
  };

  if (!loaded) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="text-signal-data/20 text-xs font-mono">Loading settings...</span>
      </div>
    );
  }

  const inputClass = "flex-1 bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/70 focus:outline-none focus:border-signal-data/30 placeholder:text-signal-data/20";
  const btnClass = "px-3 py-1.5 text-[10px] font-mono bg-signal-data/10 text-signal-data/70 rounded border border-signal-data/20 hover:bg-signal-data/20 disabled:opacity-40";

  return (
    <div className="h-full overflow-y-auto px-4 py-4 space-y-6">
      <div className="text-[9px] font-mono tracking-widest text-signal-data/30">API KEYS</div>

      {/* Anthropic */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-signal-data/40">ANTHROPIC_API_KEY</label>
        <div className="flex gap-2">
          <input type="password" value={anthropicKey} onChange={e => setAnthropicKey(e.target.value)} placeholder="sk-ant-..." className={inputClass} />
          <button onClick={() => save('ANTHROPIC_API_KEY', anthropicKey)} disabled={saving === 'ANTHROPIC_API_KEY'} className={btnClass}>
            {saving === 'ANTHROPIC_API_KEY' ? '...' : 'SAVE'}
          </button>
        </div>
      </div>

      {/* OpenAI */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-signal-data/40">OPENAI_API_KEY</label>
        <div className="flex gap-2">
          <input type="password" value={openaiKey} onChange={e => setOpenaiKey(e.target.value)} placeholder="sk-..." className={inputClass} />
          <button onClick={() => save('OPENAI_API_KEY', openaiKey)} disabled={saving === 'OPENAI_API_KEY'} className={btnClass}>
            {saving === 'OPENAI_API_KEY' ? '...' : 'SAVE'}
          </button>
        </div>
      </div>

      <div className="border-t border-white/[0.04] pt-4">
        <div className="text-[9px] font-mono tracking-widest text-signal-data/30 mb-4">LOCAL ENDPOINTS</div>
      </div>

      {/* LM Studio */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-signal-data/40">LM_STUDIO_URL</label>
        <div className="flex gap-2">
          <input type="text" value={lmStudioUrl} onChange={e => setLmStudioUrl(e.target.value)} placeholder="http://localhost:1234/v1" className={inputClass} />
          <button onClick={() => save('LM_STUDIO_URL', lmStudioUrl)} disabled={saving === 'LM_STUDIO_URL'} className={btnClass}>
            {saving === 'LM_STUDIO_URL' ? '...' : 'SAVE'}
          </button>
        </div>
      </div>

      {/* Creative Node */}
      <div className="space-y-1">
        <label className="text-[10px] font-mono text-signal-data/40">CREATIVE_NODE_URL</label>
        <div className="flex gap-2">
          <input type="text" value={creativeUrl} onChange={e => setCreativeUrl(e.target.value)} placeholder="http://localhost:8000" className={inputClass} />
          <button onClick={() => save('CREATIVE_NODE_URL', creativeUrl)} disabled={saving === 'CREATIVE_NODE_URL'} className={btnClass}>
            {saving === 'CREATIVE_NODE_URL' ? '...' : 'SAVE'}
          </button>
        </div>
      </div>

      {/* Wire presets */}
      <div className="border-t border-white/[0.04] pt-4">
        <WirePresets />
      </div>
    </div>
  );
}

function PipelinePanel() {
  const { pipelineNodes, lastResult } = usePipelineStore();
  const { wires } = useInfraStore();
  const { pipelineInput, setPipelineInput } = useUIStore();
  const { run, isRunning } = usePipelineStore();

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Wiring summary */}
        <div>
          <div className="text-[9px] font-mono tracking-widest text-signal-data/30 mb-2">ACTIVE WIRES</div>
          {wires.length === 0 ? (
            <div className="text-[10px] font-mono text-signal-data/15">
              No wires — flip to back and connect machines to models
            </div>
          ) : (
            <div className="space-y-1">
              {wires.map(w => (
                <div key={w.id} className="text-[10px] font-mono text-signal-data/40 flex items-center gap-2">
                  <span className="text-signal-data/50">{w.fromPortId.split(':')[0]}</span>
                  <span className="text-signal-data/20">→</span>
                  <span className="text-signal-trigger/50">{w.toPortId.split(':')[0]}</span>
                  <span className="text-signal-data/15">({w.signalType})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pipeline JSON */}
        <div>
          <div className="text-[9px] font-mono tracking-widest text-signal-data/30 mb-2">PIPELINE</div>
          <pre className="text-[10px] font-mono text-signal-data/30 bg-rack-body rounded p-2 overflow-x-auto">
            {JSON.stringify(pipelineNodes, null, 2) || '[]'}
          </pre>
        </div>

        {/* Last result */}
        {lastResult && (
          <div>
            <div className="text-[9px] font-mono tracking-widest text-signal-data/30 mb-2">LAST OUTPUT</div>
            <div className="text-sm font-mono text-signal-data bg-signal-data/5 rounded p-2 border border-signal-data/10">
              {String(lastResult.output)}
            </div>
          </div>
        )}
      </div>

      {/* Run bar */}
      <div className="px-4 py-3 border-t border-white/[0.04] flex items-center gap-2">
        <input
          type="text"
          value={pipelineInput}
          onChange={e => setPipelineInput(e.target.value)}
          className="flex-1 bg-rack-body border border-signal-data/10 rounded px-3 py-1.5 text-sm font-mono text-signal-data/80 focus:outline-none focus:border-signal-data/30 placeholder:text-signal-data/20"
          placeholder="Pipeline input..."
        />
        <button
          onClick={() => run(pipelineInput)}
          disabled={isRunning}
          className="px-4 py-1.5 text-xs font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded border border-signal-data/20 hover:bg-signal-data/20 disabled:opacity-40"
        >
          RUN
        </button>
      </div>
    </div>
  );
}
