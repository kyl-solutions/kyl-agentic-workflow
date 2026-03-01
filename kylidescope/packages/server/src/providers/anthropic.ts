import Anthropic from '@anthropic-ai/sdk';
import type { InferenceProvider, ChatMessage, ChatOptions } from './types';

export class AnthropicProvider implements InferenceProvider {
  readonly name = 'anthropic';
  readonly providerType = 'anthropic' as const;
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async *chat(messages: ChatMessage[], options?: ChatOptions): AsyncGenerator<string, void, unknown> {
    const model = options?.model || 'claude-sonnet-4-6';
    const systemPrompt = options?.systemPrompt || messages.find(m => m.role === 'system')?.content;
    const userMessages = messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const stream = this.client.messages.stream({
      model,
      max_tokens: options?.maxTokens || 4096,
      temperature: options?.temperature,
      system: systemPrompt,
      messages: userMessages,
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }
  }

  async health(): Promise<boolean> {
    try {
      // Lightweight check — just see if the API key works
      const response = await this.client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }],
      });
      return response.id !== undefined;
    } catch {
      return false;
    }
  }

  updateApiKey(apiKey: string): void {
    this.client = new Anthropic({ apiKey });
  }
}
