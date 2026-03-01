import { useState, useRef, useEffect } from 'react';
import { useAgentStore } from '@/store/agent';
import { useRackStore } from '@/store/rack';
import { usePipelineStore } from '@/store/pipeline';

export function AgentLane() {
  const { messages, latestAnalysis, pendingActions, isSending, sendMessage, dismissAction } = useAgentStore();
  const pipelineNodes = usePipelineStore(s => s.pipelineNodes);
  const addModule = useRackStore(s => s.addModule);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isSending) return;
    setInput('');
    sendMessage(text, pipelineNodes);
  };

  const handleApplyAction = (action: typeof pendingActions[0], index: number) => {
    if (action.type === 'add_node' && action.node) {
      const role = action.node.role as string;
      const op = action.node.op as string | undefined;
      const type = role === 'control' ? 'control' : (op || 'uppercase');
      addModule(type);
    }
    dismissAction(index);
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 py-2 border-b border-white/5">
        <span className="text-[10px] font-mono font-bold tracking-widest text-white/50">
          AGENT
        </span>
      </div>

      {/* Analysis cards */}
      {latestAnalysis && latestAnalysis.recommendations.length > 0 && (
        <div className="px-3 py-2 space-y-1 border-b border-white/5">
          {latestAnalysis.recommendations.map((rec, i) => (
            <div key={i} className="text-[10px] font-mono text-signal-control/80 bg-signal-control/5 rounded px-2 py-1.5 border border-signal-control/10">
              {rec}
            </div>
          ))}
        </div>
      )}

      {/* Pending actions */}
      {pendingActions.length > 0 && (
        <div className="px-3 py-2 space-y-1 border-b border-white/5">
          {pendingActions.map((action, i) => (
            <div key={i} className="flex items-center gap-2 text-[10px] font-mono bg-signal-data/5 rounded px-2 py-1.5 border border-signal-data/10">
              <span className="text-signal-data/80 flex-1">{action.type}: {JSON.stringify(action.node)}</span>
              <button
                onClick={() => handleApplyAction(action, i)}
                className="text-signal-data hover:text-signal-data/80 font-bold"
              >
                APPLY
              </button>
              <button
                onClick={() => dismissAction(i)}
                className="text-white/30 hover:text-white/50"
              >
                X
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`text-xs font-mono rounded px-2 py-1.5 ${
              msg.role === 'user'
                ? 'bg-white/5 text-white/70 ml-4'
                : 'bg-signal-data/5 text-signal-data/80 mr-4'
            }`}
          >
            {msg.text}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="px-3 py-2 border-t border-white/5">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            placeholder="e.g. add compute uppercase"
            className="flex-1 bg-black/30 border border-white/10 rounded px-2 py-1.5 text-xs font-mono text-white/80 placeholder:text-white/20 focus:outline-none focus:border-signal-data/30"
          />
          <button
            onClick={handleSend}
            disabled={isSending}
            className="px-3 py-1.5 text-[10px] font-mono font-bold bg-signal-data/10 text-signal-data/80 rounded border border-signal-data/20 hover:bg-signal-data/20 transition-colors disabled:opacity-40"
          >
            SEND
          </button>
        </div>
      </div>
    </div>
  );
}
