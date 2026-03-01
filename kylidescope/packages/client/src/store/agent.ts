import { create } from 'zustand';
import type { AgentMessage, AgentAnalysis, AgentAction } from '@/types/agent';
import { sendAgentMessage, sendAgentLog, streamChat } from '@/lib/api';
import type { ChatMessage, WireConfig } from '@/lib/api';

interface AgentState {
  messages: AgentMessage[];
  chatHistory: ChatMessage[];
  latestAnalysis: AgentAnalysis | null;
  pendingActions: AgentAction[];
  isSending: boolean;
  activeWireId: string | null;

  sendMessage: (text: string, pipeline: unknown[]) => Promise<void>;
  sendWiredChat: (text: string, machineId: string, wires: WireConfig[]) => Promise<void>;
  logPipelineChange: (pipeline: unknown[], input?: unknown, entry?: string) => Promise<void>;
  applyAction: (action: AgentAction) => void;
  dismissAction: (index: number) => void;
  clearMessages: () => void;
  setActiveWire: (wireId: string | null) => void;
}

export const useAgentStore = create<AgentState>((set, get) => ({
  messages: [],
  chatHistory: [],
  latestAnalysis: null,
  pendingActions: [],
  isSending: false,
  activeWireId: null,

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

    set(state => ({
      messages: [...state.messages, userMsg],
      chatHistory: history,
      isSending: true,
      activeWireId: wire?.id || null,
    }));

    // Create a placeholder assistant message for streaming
    const assistantMsg: AgentMessage = {
      role: 'agent',
      text: '',
      timestamp: new Date().toISOString(),
    };
    set(state => ({ messages: [...state.messages, assistantMsg] }));

    try {
      await streamChat(
        machineId,
        history,
        wires,
        (token) => {
          // Append token to the last message
          set(state => {
            const msgs = [...state.messages];
            const last = msgs[msgs.length - 1];
            if (last && last.role === 'agent') {
              msgs[msgs.length - 1] = { ...last, text: last.text + token };
            }
            return { messages: msgs };
          });
        },
        () => {
          // Done — update chat history with the full response
          const finalText = get().messages[get().messages.length - 1]?.text || '';
          set(state => ({
            chatHistory: [...state.chatHistory, { role: 'assistant' as const, content: finalText }],
            isSending: false,
            activeWireId: null,
          }));
        },
        (error) => {
          // Error — update the last message
          set(state => {
            const msgs = [...state.messages];
            const last = msgs[msgs.length - 1];
            if (last && last.role === 'agent') {
              msgs[msgs.length - 1] = { ...last, text: `Error: ${error}` };
            }
            return { messages: msgs, isSending: false, activeWireId: null };
          });
        }
      );
    } catch (err) {
      set(state => {
        const msgs = [...state.messages];
        const last = msgs[msgs.length - 1];
        if (last && last.role === 'agent') {
          msgs[msgs.length - 1] = {
            ...last,
            text: `Error: ${err instanceof Error ? err.message : String(err)}`,
          };
        }
        return { messages: msgs, isSending: false, activeWireId: null };
      });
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

  clearMessages: () => set({ messages: [], chatHistory: [], pendingActions: [] }),

  setActiveWire: (wireId) => set({ activeWireId: wireId }),
}));
