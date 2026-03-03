import { create } from 'zustand';
import type { AgentMessage, AgentAnalysis, AgentAction, ToolEvent } from '@/types/agent';
import { sendAgentMessage, sendAgentLog, streamChat } from '@/lib/api';
import type { ChatMessage, WireConfig, StreamChatCallbacks } from '@/lib/api';
import type { WireState } from '@/types/machine';
import { useInfraStore } from './infrastructure';

interface AgentState {
  messages: AgentMessage[];
  chatHistory: ChatMessage[];
  latestAnalysis: AgentAnalysis | null;
  pendingActions: AgentAction[];
  isSending: boolean;
  activeWireId: string | null;
  wireStates: Record<string, WireState>;

  sendMessage: (text: string, pipeline: unknown[]) => Promise<void>;
  sendWiredChat: (text: string, machineId: string, wires: WireConfig[]) => Promise<void>;
  logPipelineChange: (pipeline: unknown[], input?: unknown, entry?: string) => Promise<void>;
  applyAction: (action: AgentAction) => void;
  dismissAction: (index: number) => void;
  clearMessages: () => void;
  setActiveWire: (wireId: string | null) => void;
  setWireState: (wireId: string, state: WireState) => void;
}

export const useAgentStore = create<AgentState>((set, get) => ({
  messages: [],
  chatHistory: [],
  latestAnalysis: null,
  pendingActions: [],
  isSending: false,
  activeWireId: null,
  wireStates: {},

  sendMessage: async (text, pipeline) => {
    const userMsg: AgentMessage = {
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    set(state => ({ messages: [...state.messages, userMsg], isSending: true }));

    try {
      const res = await sendAgentMessage(text, pipeline);
      const agentMsg: AgentMessage = {
        role: 'agent',
        text: res.reply,
        timestamp: new Date().toISOString(),
        actions: res.actions,
      };

      set(state => ({
        messages: [...state.messages, agentMsg],
        latestAnalysis: res.analysis,
        pendingActions: res.actions.length > 0
          ? [...state.pendingActions, ...res.actions]
          : state.pendingActions,
        isSending: false,
      }));
    } catch (err) {
      const errorMsg: AgentMessage = {
        role: 'agent',
        text: `Error: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: new Date().toISOString(),
      };
      set(state => ({ messages: [...state.messages, errorMsg], isSending: false }));
    }
  },

  sendWiredChat: async (text, machineId, wires) => {
    const userMsg: AgentMessage = {
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const chatMsg: ChatMessage = { role: 'user', content: text };
    const history = [...get().chatHistory, chatMsg];

    // Find which wire carries this message to set active
    const wire = wires.find(w =>
      w.fromPortId.startsWith(machineId + ':') && w.signalType === 'data'
    );
    const wireId = wire?.id || null;

    // Transition: idle → active
    set(state => ({
      messages: [...state.messages, userMsg],
      chatHistory: history,
      isSending: true,
      activeWireId: wireId,
    }));
    if (wireId) get().setWireState(wireId, 'active');

    // Placeholder assistant message for streaming
    const assistantMsg: AgentMessage = {
      role: 'agent',
      text: '',
      timestamp: new Date().toISOString(),
      toolEvents: [],
    };
    set(state => ({ messages: [...state.messages, assistantMsg] }));

    let firstChunk = true;

    // Helper to update the last (assistant) message
    const updateLast = (updater: (msg: AgentMessage) => AgentMessage) => {
      set(state => {
        const msgs = [...state.messages];
        const last = msgs[msgs.length - 1];
        if (last && last.role === 'agent') {
          msgs[msgs.length - 1] = updater(last);
        }
        return { messages: msgs };
      });
    };

    const callbacks: StreamChatCallbacks = {
      onChunk: (text) => {
        if (firstChunk && wireId) {
          get().setWireState(wireId, 'streaming');
          firstChunk = false;
        }
        updateLast(msg => ({ ...msg, text: msg.text + text }));
      },
      onToolUse: (event) => {
        const toolEvent: ToolEvent = { type: 'tool_use', name: event.name, input: event.input };
        updateLast(msg => ({
          ...msg,
          toolEvents: [...(msg.toolEvents || []), toolEvent],
        }));
      },
      onToolResult: (event) => {
        const toolEvent: ToolEvent = {
          type: 'tool_result',
          name: event.name,
          content: event.content,
          is_error: event.is_error,
        };
        updateLast(msg => ({
          ...msg,
          toolEvents: [...(msg.toolEvents || []), toolEvent],
        }));
      },
      onThinking: (event) => {
        updateLast(msg => ({ ...msg, thinking: event.activity }));
      },
      onDone: () => {
        const finalText = get().messages[get().messages.length - 1]?.text || '';
        set(state => ({
          chatHistory: [...state.chatHistory, { role: 'assistant' as const, content: finalText }],
          isSending: false,
          activeWireId: null,
        }));
        if (wireId) {
          get().setWireState(wireId, 'complete');
          setTimeout(() => get().setWireState(wireId, 'idle'), 800);
        }
      },
      onError: (error) => {
        updateLast(msg => ({ ...msg, text: `Error: ${error}` }));
        set({ isSending: false, activeWireId: null });
        if (wireId) get().setWireState(wireId, 'idle');
      },
    };

    try {
      // Get processor + model IDs from infra store for chain resolution
      const infra = useInfraStore.getState();
      const processorIds = infra.processors
        .filter(p => p.enabled && !p.bypassed)
        .map(p => p.id);
      const modelIds = infra.models.map(m => m.id);

      await streamChat(machineId, history, wires, callbacks, undefined, undefined, processorIds, modelIds);
    } catch (err) {
      updateLast(msg => ({
        ...msg,
        text: `Error: ${err instanceof Error ? err.message : String(err)}`,
      }));
      set({ isSending: false, activeWireId: null });
      if (wireId) get().setWireState(wireId, 'idle');
    }
  },

  logPipelineChange: async (pipeline, input, entry) => {
    try {
      const res = await sendAgentLog(pipeline, input, entry, 'edit');
      set({ latestAnalysis: res.analysis });
    } catch {
      // Silent — don't interrupt the user's workflow for a log failure
    }
  },

  applyAction: (action) => {
    set(state => ({
      pendingActions: state.pendingActions.filter(a => a !== action),
    }));
  },

  dismissAction: (index) => {
    set(state => ({
      pendingActions: state.pendingActions.filter((_, i) => i !== index),
    }));
  },

  clearMessages: () => set({ messages: [], chatHistory: [], pendingActions: [], wireStates: {} }),

  setActiveWire: (wireId) => set({ activeWireId: wireId }),

  setWireState: (wireId, state) => {
    if (state === 'idle') {
      set(s => {
        const next = { ...s.wireStates };
        delete next[wireId];
        return { wireStates: next };
      });
    } else {
      set(s => ({ wireStates: { ...s.wireStates, [wireId]: state } }));
    }
  },
}));
