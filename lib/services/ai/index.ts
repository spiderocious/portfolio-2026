import type { AIProvider, ChatMessage, ProviderName } from "./types";
import { OpenAIProvider } from "./openai-provider";
import { AnthropicProvider } from "./anthropic-provider";

export type { AIProvider, ChatMessage, ProviderName } from "./types";

// ─── Active-provider selection ──────────────────────────────────────────────
//
// The app talks only to `aiService`. It resolves the active provider from the
// `AI_PROVIDER` env var ("openai" | "anthropic"), defaulting to OpenAI. Switch
// providers by setting the env var and the matching key — no code change.

function resolveProviderName(): ProviderName {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (raw === "anthropic") return "anthropic";
  return "openai"; // default
}

/** Returns the active provider, or null if its API key is not configured. */
function createActiveProvider(): AIProvider | null {
  const name = resolveProviderName();

  if (name === "anthropic") {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return null;
    return new AnthropicProvider(key);
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAIProvider(key);
}

// Memoize per server runtime — the key/provider can't change without a restart.
let cached: AIProvider | null | undefined;

function getProvider(): AIProvider | null {
  if (cached === undefined) cached = createActiveProvider();
  return cached;
}

export const aiService = {
  /** True when the active provider has a configured API key. */
  isConfigured(): boolean {
    return getProvider() !== null;
  },

  /** Name of the active provider (regardless of whether a key is set). */
  activeProviderName(): ProviderName {
    return resolveProviderName();
  },

  async streamChatResponse(
    messages: ChatMessage[],
    systemPrompt: string,
    model?: string
  ): Promise<ReadableStream<Uint8Array>> {
    const provider = getProvider();
    if (!provider) throw new Error("ai provider not configured");
    return provider.streamChatResponse(messages, systemPrompt, model);
  },

  async generateSuggestions(messages: ChatMessage[]): Promise<string[]> {
    const provider = getProvider();
    if (!provider) return [];
    return provider.generateSuggestions(messages);
  },
};
