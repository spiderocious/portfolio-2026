import OpenAI from "openai";
import type { AIProvider, ChatMessage, ProviderName } from "./types";
import { SUGGESTIONS_SYSTEM_PROMPT, buildSuggestionsUserPrompt } from "./suggestions-prompt";

const DEFAULT_CHAT_MODEL = "gpt-4o-mini";
const SUGGESTIONS_MODEL = "gpt-4o-mini";

export class OpenAIProvider implements AIProvider {
  readonly name: ProviderName = "openai";
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey });
  }

  async streamChatResponse(
    messages: ChatMessage[],
    systemPrompt: string,
    model: string = DEFAULT_CHAT_MODEL
  ): Promise<ReadableStream<Uint8Array>> {
    const stream = await this.client.chat.completions.create({
      model,
      stream: true,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    });

    return new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content ?? "";
            if (text) controller.enqueue(encoder.encode(text));
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        stream.controller.abort();
      },
    });
  }

  async generateSuggestions(messages: ChatMessage[]): Promise<string[]> {
    try {
      const completion = await this.client.chat.completions.create({
        model: SUGGESTIONS_MODEL,
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SUGGESTIONS_SYSTEM_PROMPT },
          { role: "user", content: buildSuggestionsUserPrompt(messages) },
        ],
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      return parseSuggestions(raw);
    } catch {
      return [];
    }
  }
}

function parseSuggestions(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as { suggestions?: string[] };
    return (parsed.suggestions ?? [])
      .filter((s) => typeof s === "string" && s.trim().length > 0)
      .slice(0, 3);
  } catch {
    return [];
  }
}
