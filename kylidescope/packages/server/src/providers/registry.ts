import type { InferenceProvider, ChatMessage, ChatOptions } from './types';
import { AnthropicProvider } from './anthropic';
import { OpenAICompatProvider } from './openai-compat';
import { env } from '../config';

// Maps model ID (from client) → provider instance + actual model string
interface ModelMapping {
  provider: InferenceProvider;
  modelId: string;
}

class ProviderRegistry {
  private providers: Map<string, InferenceProvider> = new Map();
  private modelMap: Map<string, ModelMapping> = new Map();

  init() {
    // Anthropic
    if (env.ANTHROPIC_API_KEY) {
      const anthropic = new AnthropicProvider(env.ANTHROPIC_API_KEY);
      this.providers.set('anthropic', anthropic);
      this.modelMap.set('claude-opus', { provider: anthropic, modelId: 'claude-opus-4-6' });
      this.modelMap.set('claude-sonnet', { provider: anthropic, modelId: 'claude-sonnet-4-6' });
    }

    // OpenAI
    if (env.OPENAI_API_KEY) {
      const openai = new OpenAICompatProvider('openai', 'https://api.openai.com/v1', env.OPENAI_API_KEY);
      this.providers.set('openai', openai);
      this.modelMap.set('gpt-4o', { provider: openai, modelId: 'gpt-4o' });
    }

    // LM Studio (local — no API key needed)
    const lmStudio = new OpenAICompatProvider('lm-studio', env.LM_STUDIO_URL);
    this.providers.set('lm-studio', lmStudio);
    this.modelMap.set('qwen3-coder', { provider: lmStudio, modelId: 'qwen3-coder-32b-q4km' });

    // Creative Node (FastAPI — OpenAI-compat endpoint)
    const creative = new OpenAICompatProvider('creative-node', env.CREATIVE_NODE_URL + '/v1');
    this.providers.set('creative-node', creative);
    this.modelMap.set('qwen-vl', { provider: creative, modelId: 'qwen2.5-vl-32b-q4km' });

    console.log(`Provider registry initialized: ${this.modelMap.size} models mapped`);
  }

  reinit() {
    this.providers.clear();
    this.modelMap.clear();
    this.init();
  }

  getMapping(modelId: string): ModelMapping | undefined {
    return this.modelMap.get(modelId);
  }

  async *chat(modelId: string, messages: ChatMessage[], options?: ChatOptions): AsyncGenerator<string, void, unknown> {
    const mapping = this.modelMap.get(modelId);
    if (!mapping) {
      throw new Error(`No provider registered for model: ${modelId}`);
    }
    yield* mapping.provider.chat(messages, { ...options, model: mapping.modelId });
  }

  async healthCheck(modelId: string): Promise<boolean> {
    const mapping = this.modelMap.get(modelId);
    if (!mapping) return false;
    return mapping.provider.health();
  }

  async healthCheckAll(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};
    // Deduplicate — multiple models may share a provider
    const checked = new Map<InferenceProvider, boolean>();

    for (const [id, mapping] of this.modelMap) {
      if (checked.has(mapping.provider)) {
        results[id] = checked.get(mapping.provider)!;
      } else {
        const ok = await mapping.provider.health();
        checked.set(mapping.provider, ok);
        results[id] = ok;
      }
    }
    return results;
  }

  registerModel(id: string, providerName: string, modelId: string, baseURL?: string, apiKey?: string) {
    let provider = this.providers.get(providerName);
    if (!provider && baseURL) {
      provider = new OpenAICompatProvider(providerName, baseURL, apiKey);
      this.providers.set(providerName, provider);
    }
    if (provider) {
      this.modelMap.set(id, { provider, modelId });
    }
  }

  listModels(): string[] {
    return Array.from(this.modelMap.keys());
  }
}

export const registry = new ProviderRegistry();
