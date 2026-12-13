// ─── Provider-agnostic AI layer ─────────────────────────────────────────────
//
// Both the OpenAI and Anthropic providers implement `AIProvider`. App code
// never imports a vendor SDK directly — it talks to the `AIService` (see
// ./index.ts), which delegates to whichever provider is active.

/** A single turn in a chat, independent of any vendor's message shape. */
export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

/** Identifier for the active provider. */
export type ProviderName = "openai" | "anthropic";

export interface AIProvider {
  /** Which provider this is — handy for logging / debugging. */
  readonly name: ProviderName;

  /**
   * Stream a chat completion as raw UTF-8 text chunks (no SSE framing,
   * no JSON — just the assistant's text as it is generated). The caller
   * owns persistence and HTTP response shaping.
   */
  streamChatResponse(
    messages: ChatMessage[],
    systemPrompt: string,
    model?: string
  ): Promise<ReadableStream<Uint8Array>>;

  /**
   * Given recent conversation turns, return up to 3 short follow-up
   * questions a visitor might ask next. Implementations should be
   * best-effort and resolve to `[]` on any failure (the caller supplies
   * its own fallback list).
   */
  generateSuggestions(messages: ChatMessage[]): Promise<string[]>;
}
