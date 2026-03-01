export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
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
