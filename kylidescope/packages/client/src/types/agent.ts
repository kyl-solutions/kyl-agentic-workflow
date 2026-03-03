export interface AgentAnalysis {
  nodeCount: number;
  roles: Record<string, number>;
  ops: Record<string, number>;
  suggestedAdapters: Array<{ op: string; adapter: string }>;
  notes: string[];
  recommendations: string[];
}

export interface AgentAction {
  type: string;
  node?: Record<string, unknown>;
  connectTo?: string;
}

export interface AgentMessageResponse {
  reply: string;
  analysis: AgentAnalysis;
  actions: AgentAction[];
}

export interface ToolEvent {
  type: 'tool_use' | 'tool_result';
  name: string;
  input?: Record<string, unknown>;
  content?: string;
  is_error?: boolean;
}

export interface AgentMessage {
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  actions?: AgentAction[];
  toolEvents?: ToolEvent[];
  thinking?: string;
}
