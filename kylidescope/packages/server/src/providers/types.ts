export interface TextContent {
  type: 'text';
  text: string;
}

export interface ImageContent {
  type: 'image';
  source: {
    type: 'base64';
    media_type: string;
    data: string;
  };
}

export interface ToolUseContent {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultContent {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

export type ContentBlock = TextContent | ImageContent;

// Structured SSE events for relay chat (tool-aware)
export type RelaySSEEvent =
  | { type: 'thinking'; activity: string }
  | { type: 'tool_use'; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; name: string; content: string; is_error: boolean }
  | { type: 'chunk'; text: string }
  | { type: 'done' };

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string | ContentBlock[];
}

export interface ChatOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}

export interface InferenceProvider {
  readonly name: string;
  readonly providerType: 'anthropic' | 'openai-compat';

  chat(messages: ChatMessage[], options?: ChatOptions): AsyncGenerator<string, void, unknown>;
  health(): Promise<boolean>;
}
