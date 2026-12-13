import Anthropic from "@anthropic-ai/sdk";
import type { AIProvider, ChatMessage, ProviderName } from "./types";
import { SUGGESTIONS_SYSTEM_PROMPT, buildSuggestionsUserPrompt } from "./suggestions-prompt";

const DEFAULT_CHAT_MODEL = "claude-haiku-5-5";
const SUGGESTIONS_MODEL = "claude-haiku-5-5";

// Haiku 5.5 supports up to 128K output tokens; keep a sane ceiling for a
// portfolio chat widget. Streaming avoids HTTP timeouts on larger values.
const CHAT_MAX_TOKENS = 2048;
const SUGGESTIONS_MAX_TOKENS = 256;

export class AnthropicProvider implements AIProvider {
  readonly name: ProviderName = "anthropic";
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async streamChatResponse(
    messages: ChatMessage[],
    systemPrompt: string,
    model: string = DEFAULT_CHAT_MODEL
  ): Promise<ReadableStream<Uint8Array>> {
    // Anthropic takes the system prompt as a top-level param, NOT as a
    // message with role "system".
    const stream = this.client.messages.stream({
      model,
      max_tokens: CHAT_MAX_TOKENS,
      system: systemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    return new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const event of stream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              controller.enqueue(encoder.encode(event.delta.text));
            }
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        stream.abort();
      },
    });
  }

  async generateSuggestions(messages: ChatMessage[]): Promise<string[]> {
    try {
      // Anthropic has no `response_format: json_object`; the system prompt
      // already asks for strict JSON, and we parse defensively below.
      const message = await this.client.messages.create({
        model: SUGGESTIONS_MODEL,
        max_tokens: SUGGESTIONS_MAX_TOKENS,
        system: SUGGESTIONS_SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildSuggestionsUserPrompt(messages) }],
      });

      const raw = message.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");

      return parseSuggestions(raw);
    } catch {
      return [];
    }
  }
}

function parseSuggestions(raw: string): string[] {
  // The model may wrap JSON in prose or a ```json fence; extract the object.
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as { suggestions?: string[] };
    return (parsed.suggestions ?? [])
      .filter((s) => typeof s === "string" && s.trim().length > 0)
      .slice(0, 3);
  } catch {
    return [];
  }
}
