import { registry } from '../providers/registry';
import type { RelaySession } from '../relay/session-store';
import type { ChatMessage } from '../providers/types';

// Summary generation config
const SUMMARY_THRESHOLD = 6; // Min messages before generating
const SUMMARY_UPDATE_INTERVAL = 4; // Regenerate after N new messages
const SUMMARY_MAX_INPUT = 8000; // Max chars of conversation to feed
const PREFERRED_MODELS = ['claude-sonnet', 'claude-opus', 'gpt-4o']; // Cheapest first

/**
 * Check if a session needs a summary (re)generated.
 */
export function needsSummary(session: RelaySession): boolean {
  if (session.messages.length < SUMMARY_THRESHOLD) return false;
  if (!session.summary) return true;
  return session.messages.length - (session.summaryMessageCount || 0) >= SUMMARY_UPDATE_INTERVAL;
}

/**
 * Build a condensed transcript from session messages for summarization.
 */
function buildTranscript(messages: ChatMessage[]): string {
  const lines: string[] = [];
  let totalLen = 0;

  for (const msg of messages) {
    if (totalLen > SUMMARY_MAX_INPUT) break;

    const text = typeof msg.content === 'string'
      ? msg.content
      : msg.content
          .filter(b => b.type === 'text')
          .map(b => (b as { text: string }).text)
          .join('');

    if (!text.trim()) continue;

    const truncated = text.length > 500 ? text.slice(0, 500) + '...' : text;
    lines.push(`[${msg.role}]: ${truncated}`);
    totalLen += truncated.length;
  }

  return lines.join('\n\n');
}

/**
 * Find the cheapest available model for summary generation.
 */
function pickSummaryModel(): string | null {
  for (const id of PREFERRED_MODELS) {
    if (registry.getMapping(id)) return id;
  }
  // Fallback: first available model
  const all = registry.listModels();
  return all.length > 0 ? all[0] : null;
}

/**
 * Generate a session summary using an available model.
 * Returns the summary text, or null if generation fails.
 */
export async function generateSummary(session: RelaySession): Promise<string | null> {
  const modelId = pickSummaryModel();
  if (!modelId) {
    console.warn('[session-summary] No model available for summary generation');
    return null;
  }

  const transcript = buildTranscript(session.messages);
  if (!transcript.trim()) return null;

  const prompt: ChatMessage[] = [
    {
      role: 'user',
      content: `Summarize this conversation in 2-3 sentences. Focus on: what the user asked about, what was accomplished, and any pending tasks or decisions. Be factual and concise.

<conversation>
${transcript}
</conversation>

Summary:`,
    },
  ];

  try {
    let result = '';
    const stream = registry.chat(modelId, prompt, {
      maxTokens: 300,
      temperature: 0.3,
      systemPrompt: 'You are a precise conversation summarizer. Output only the summary, no preamble.',
    });

    for await (const token of stream) {
      result += token;
    }

    return result.trim() || null;
  } catch (e) {
    console.warn('[session-summary] Generation failed:', e instanceof Error ? e.message : e);
    return null;
  }
}
