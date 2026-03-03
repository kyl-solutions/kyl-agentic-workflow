import Anthropic from '@anthropic-ai/sdk';
import type { MessageParam } from '@anthropic-ai/sdk/resources/messages';
import type { InferenceProvider, ChatMessage, ChatOptions, RelaySSEEvent } from './types';
import type { ToolDefinition } from '../engine/tool-definitions';
import { executeTool } from '../engine/tool-executor';

// ─── Retry config ────────────────────────────────────────────────────────────
// The SDK retries HTTP-level 529/429 (maxRetries: 4).
// But SSE-level errors (HTTP 200 + error event in stream) are NOT retried by
// the SDK because the HTTP response was 200. We retry those ourselves.
const APP_RETRIES = 3;
const RETRY_BASE_MS = 5_000; // 5s, 10s, 15s

export class AnthropicProvider implements InferenceProvider {
  readonly name = 'anthropic';
  readonly providerType = 'anthropic' as const;
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 4 });
  }

  // Tools that modify code — triggers reflect-refine if used
  private static WRITE_TOOLS = new Set(['write_file', 'edit_file', 'run_command']);

  // ─── Error helpers ───────────────────────────────────────────────────────

  /**
   * Detect if an error is a transient overloaded/rate-limit that should be retried.
   * Covers both HTTP-level (status 529/429) and SSE-level (error.type = overloaded_error).
   */
  private static isRetryable(e: unknown): boolean {
    if (!e || typeof e !== 'object') return false;

    // HTTP-level: status is a number
    if ('status' in e) {
      const s = (e as { status: unknown }).status;
      if (s === 529 || s === 429) return true;
    }

    // SSE-level: error body has type field (status is undefined)
    if ('error' in e) {
      const body = (e as { error: unknown }).error;
      if (body && typeof body === 'object') {
        const t = (body as Record<string, unknown>).type;
        if (t === 'overloaded_error' || t === 'rate_limit_error') return true;
        // Nested: { type: "error", error: { type: "overloaded_error" } }
        const inner = (body as Record<string, unknown>).error;
        if (inner && typeof inner === 'object') {
          const it = (inner as Record<string, unknown>).type;
          if (it === 'overloaded_error' || it === 'rate_limit_error') return true;
        }
      }
    }

    // Last resort: check message string
    const msg = e instanceof Error ? e.message : String(e);
    if (/overloaded/i.test(msg)) return true;

    return false;
  }

  /** Map any API error shape to a clean user-facing message */
  private static friendlyMessage(e: unknown): string {
    if (!e || typeof e !== 'object') return `API error: ${String(e)}`;

    // HTTP-level status
    if ('status' in e) {
      const s = (e as { status: unknown }).status;
      if (typeof s === 'number') {
        if (s === 529) return 'Anthropic API is overloaded. Try again in a moment.';
        if (s === 429) return 'Rate limited by Anthropic. Wait a moment and try again.';
        if (s === 401) return 'Invalid API key. Check your settings.';
        if (s === 400) return `Bad request: ${e instanceof Error ? e.message : 'check model and parameters'}`;
      }
    }

    // SSE-level: check nested error types
    if ('error' in e) {
      const body = (e as { error: unknown }).error;
      const errType = AnthropicProvider.extractErrorType(body);
      if (errType === 'overloaded_error') return 'Anthropic API is overloaded. Try again in a moment.';
      if (errType === 'rate_limit_error') return 'Rate limited by Anthropic. Wait a moment and try again.';
      if (errType === 'authentication_error') return 'Invalid API key. Check your settings.';
    }

    // Fallback: check message text
    const msg = e instanceof Error ? e.message : String(e);
    if (/overloaded/i.test(msg)) return 'Anthropic API is overloaded. Try again in a moment.';

    // Truncate very long messages (like raw JSON bodies)
    return `API error: ${msg.length > 120 ? msg.slice(0, 120) + '...' : msg}`;
  }

  /** Extract error type from nested Anthropic error body */
  private static extractErrorType(body: unknown): string | null {
    if (!body || typeof body !== 'object') return null;
    const obj = body as Record<string, unknown>;
    if (typeof obj.type === 'string') {
      // Direct: { type: "overloaded_error" }
      if (obj.type !== 'error') return obj.type;
      // Nested: { type: "error", error: { type: "overloaded_error" } }
      if (obj.error && typeof obj.error === 'object') {
        const inner = obj.error as Record<string, unknown>;
        if (typeof inner.type === 'string') return inner.type;
      }
    }
    return null;
  }

  // ─── Stream helper with app-level retry ──────────────────────────────────

  /**
   * Call messages.stream() + finalMessage() with application-level retry
   * for SSE errors that the SDK doesn't retry.
   */
  private async streamWithRetry(
    params: Parameters<typeof this.client.messages.stream>[0],
    onRetry?: (attempt: number, delayMs: number) => void,
  ): Promise<Anthropic.Message> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= APP_RETRIES; attempt++) {
      try {
        const stream = this.client.messages.stream(params);
        return await stream.finalMessage();
      } catch (e) {
        lastError = e;
        const summary = e instanceof Error ? e.message.slice(0, 100) : String(e).slice(0, 100);
        console.error(`[anthropic] stream attempt ${attempt}: ${summary}`);

        if (AnthropicProvider.isRetryable(e) && attempt < APP_RETRIES) {
          const delay = (attempt + 1) * RETRY_BASE_MS;
          onRetry?.(attempt, delay);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
        break;
      }
    }
    throw lastError;
  }

  // ─── Plain chat (no tools) ───────────────────────────────────────────────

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

  // ─── Agentic chat with tools ─────────────────────────────────────────────

  /**
   * Agentic chat with tool use — STREAMING with app-level retry.
   * Max 15 tool rounds before forcing a text response.
   * When reflectRefine is enabled and write tools were used, triggers self-review.
   */
  async *chatWithTools(
    messages: ChatMessage[],
    options: ChatOptions & { systemPrompt: string; tools: ToolDefinition[]; reflectRefine?: boolean }
  ): AsyncGenerator<RelaySSEEvent, void, unknown> {
    const model = options.model || 'claude-sonnet-4-6';
    const maxRounds = 15;

    type ImageMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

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

    let usedWriteTools = false;

    for (let round = 0; round < maxRounds; round++) {
      yield { type: 'thinking', activity: round === 0 ? 'Thinking...' : 'Processing tool results...' };

      // Log payload size
      const payloadSize = JSON.stringify({ system: options.systemPrompt, tools: options.tools, messages: sdkMessages }).length;
      console.log(`[anthropic] round ${round}: model=${model}, payload≈${(payloadSize / 1024).toFixed(1)}KB, msgs=${sdkMessages.length}, tools=${options.tools.length}`);

      // ─── Stream with retry (covers both HTTP and SSE errors) ────────
      let response: Anthropic.Message;
      try {
        response = await this.streamWithRetry(
          {
            model,
            max_tokens: options.maxTokens || 4096,
            system: options.systemPrompt,
            tools: options.tools,
            messages: sdkMessages,
          },
          (_attempt, delayMs) => {
            // This callback is synchronous — we can't yield from here.
            // The retry delay happens inside streamWithRetry.
            console.log(`[anthropic] retrying in ${delayMs / 1000}s...`);
          },
        );
      } catch (e) {
        console.error(`[anthropic] all retries failed (round ${round}):`, e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200));
        yield { type: 'chunk', text: AnthropicProvider.friendlyMessage(e) };
        yield { type: 'done' };
        return;
      }

      // ─── Process response ───────────────────────────────────────────
      const toolUseBlocks = response.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use'
      );

      if (response.stop_reason === 'tool_use' && toolUseBlocks.length > 0) {
        sdkMessages.push({ role: 'assistant', content: response.content });

        for (const block of toolUseBlocks) {
          if (AnthropicProvider.WRITE_TOOLS.has(block.name)) usedWriteTools = true;
        }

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

        sdkMessages.push({ role: 'user', content: toolResultBlocks });
        continue;
      }

      // ─── Final text response ────────────────────────────────────────
      let finalText = '';
      for (const block of response.content) {
        if (block.type === 'text' && block.text) finalText += block.text;
      }

      // ─── Reflect-Refine pass (non-critical) ────────────────────────
      if (options.reflectRefine && usedWriteTools && round > 0) {
        yield { type: 'thinking', activity: 'Reviewing changes...' };

        sdkMessages.push({ role: 'assistant', content: response.content });
        sdkMessages.push({
          role: 'user',
          content: 'Review the changes you just made. Check for: bugs, missing imports, typos, incorrect logic, and incomplete implementations. If you find issues, use edit_file to fix them and explain what you fixed. If everything looks correct, respond with a brief confirmation starting with "LGTM".',
        });

        let reviewResponse: Anthropic.Message;
        try {
          reviewResponse = await this.streamWithRetry({
            model,
            max_tokens: options.maxTokens || 4096,
            system: options.systemPrompt,
            tools: options.tools,
            messages: sdkMessages,
          });
        } catch {
          // Non-critical — yield what we have
          yield { type: 'chunk', text: finalText };
          yield { type: 'done' };
          return;
        }

        const reviewToolUse = reviewResponse.content.filter(
          (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use'
        );

        if (reviewResponse.stop_reason === 'tool_use' && reviewToolUse.length > 0) {
          sdkMessages.push({ role: 'assistant', content: reviewResponse.content });

          const fixResults: Array<{
            type: 'tool_result';
            tool_use_id: string;
            content: string;
            is_error: boolean;
          }> = [];

          for (const block of reviewToolUse) {
            const toolInput = (block.input || {}) as Record<string, unknown>;
            yield { type: 'tool_use', name: block.name, input: toolInput };
            const result = await executeTool(block.name, toolInput);
            yield { type: 'tool_result', name: block.name, content: result.content, is_error: result.isError };
            fixResults.push({ type: 'tool_result', tool_use_id: block.id, content: result.content, is_error: result.isError });
          }

          sdkMessages.push({ role: 'user', content: fixResults });

          try {
            const finalResponse = await this.streamWithRetry({
              model,
              max_tokens: 1024,
              system: options.systemPrompt,
              messages: sdkMessages,
            });
            yield { type: 'chunk', text: finalText };
            for (const block of finalResponse.content) {
              if (block.type === 'text' && block.text) {
                yield { type: 'chunk', text: '\n\n---\n**Self-review fixes applied:**\n' + block.text };
              }
            }
          } catch {
            yield { type: 'chunk', text: finalText };
          }
        } else {
          yield { type: 'chunk', text: finalText };
          for (const block of reviewResponse.content) {
            if (block.type === 'text' && block.text && !block.text.startsWith('LGTM')) {
              yield { type: 'chunk', text: '\n\n---\n**Review notes:** ' + block.text };
            }
          }
        }
      } else {
        yield { type: 'chunk', text: finalText };
      }

      yield { type: 'done' };
      return;
    }

    yield { type: 'chunk', text: '\n\n*[Reached maximum tool rounds — try a more specific request]*' };
    yield { type: 'done' };
  }

  async health(): Promise<boolean> {
    try {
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
    this.client = new Anthropic({ apiKey, maxRetries: 4 });
  }
}
