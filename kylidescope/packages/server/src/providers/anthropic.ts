import Anthropic from '@anthropic-ai/sdk';
import type { MessageParam } from '@anthropic-ai/sdk/resources/messages';
import type { InferenceProvider, ChatMessage, ChatOptions, RelaySSEEvent } from './types';
import type { ToolDefinition } from '../engine/tool-definitions';
import { executeTool } from '../engine/tool-executor';

export class AnthropicProvider implements InferenceProvider {
  readonly name = 'anthropic';
  readonly providerType = 'anthropic' as const;
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async *chat(messages: ChatMessage[], options?: ChatOptions): AsyncGenerator<string, void, unknown> {
    const model = options?.model || 'claude-sonnet-4-6';
    const sysMsg = messages.find(m => m.role === 'system');
    const systemPrompt = options?.systemPrompt ||
      (sysMsg ? (typeof sysMsg.content === 'string' ? sysMsg.content : sysMsg.content.find(b => b.type === 'text')?.text) : undefined);
    type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
    const userMessages: MessageParam[] = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: typeof m.content === 'string'
          ? m.content
          : m.content.map(block =>
              block.type === 'text'
                ? { type: 'text' as const, text: block.text }
                : {
                    type: 'image' as const,
                    source: {
                      type: 'base64' as const,
                      media_type: block.source.media_type as ImageMediaType,
                      data: block.source.data,
                    },
                  }
            ),
      }));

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

  /**
   * Agentic chat with tool use. Yields structured RelaySSEEvent objects.
   * Non-streaming for tool rounds; yields final text as chunk events.
   * Max 10 tool rounds before forcing a text response.
   */
  async *chatWithTools(
    messages: ChatMessage[],
    options: ChatOptions & { systemPrompt: string; tools: ToolDefinition[] }
  ): AsyncGenerator<RelaySSEEvent, void, unknown> {
    const model = options.model || 'claude-sonnet-4-6';
    const maxRounds = 10;

    type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

    // Convert initial ChatMessage[] to SDK MessageParam[]
    const sdkMessages: MessageParam[] = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role as 'user' | 'assistant',
        content: typeof m.content === 'string'
          ? m.content
          : m.content.map(block =>
              block.type === 'text'
                ? { type: 'text' as const, text: block.text }
                : {
                    type: 'image' as const,
                    source: {
                      type: 'base64' as const,
                      media_type: block.source.media_type as ImageMediaType,
                      data: block.source.data,
                    },
                  }
            ),
      }));

    for (let round = 0; round < maxRounds; round++) {
      yield { type: 'thinking', activity: round === 0 ? 'Thinking...' : 'Processing tool results...' };

      const response = await this.client.messages.create({
        model,
        max_tokens: options.maxTokens || 4096,
        system: options.systemPrompt,
        tools: options.tools,
        messages: sdkMessages,
      });

      // Check for tool use
      const toolUseBlocks = response.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use'
      );

      if (response.stop_reason === 'tool_use' && toolUseBlocks.length > 0) {
        // Append the full assistant response to conversation
        sdkMessages.push({ role: 'assistant', content: response.content });

        // Execute each tool and build results
        const toolResultBlocks: Array<{
          type: 'tool_result';
          tool_use_id: string;
          content: string;
          is_error: boolean;
        }> = [];

        for (const block of toolUseBlocks) {
          const toolInput = (block.input || {}) as Record<string, unknown>;
          yield { type: 'tool_use', name: block.name, input: toolInput };

          const result = await executeTool(block.name, toolInput);
          yield { type: 'tool_result', name: block.name, content: result.content, is_error: result.isError };

          toolResultBlocks.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result.content,
            is_error: result.isError,
          });
        }

        // Append tool results as user message
        sdkMessages.push({ role: 'user', content: toolResultBlocks });
        continue;
      }

      // Final text response — yield as chunk events
      for (const block of response.content) {
        if (block.type === 'text' && block.text) {
          yield { type: 'chunk', text: block.text };
        }
      }

      yield { type: 'done' };
      return;
    }

    // Safety: hit max rounds
    yield { type: 'chunk', text: '\n\n*[Reached maximum tool rounds]*' };
    yield { type: 'done' };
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
