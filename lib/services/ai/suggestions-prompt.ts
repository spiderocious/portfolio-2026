import type { ChatMessage } from "./types";

// Shared prompt text for follow-up-question suggestions, so every provider
// generates suggestions with the same instructions.

export const SUGGESTIONS_SYSTEM_PROMPT =
  "You generate 3 short follow-up questions a visitor might ask next about Feranmi (a software engineer). " +
  "Questions should be: natural, curious, 4-9 words each, lowercase preferred, no emojis, and should NOT repeat what was already asked. " +
  'Return strict JSON of the form: {"suggestions":["...","...","..."]}';

export function buildSuggestionsUserPrompt(messages: ChatMessage[]): string {
  const transcript = messages
    .map((m) => `${m.role === "user" ? "VISITOR" : "FERANMI.AI"}: ${m.content}`)
    .join("\n\n");
  return `Here is the recent conversation:\n\n${transcript}\n\nSuggest 3 natural next questions.`;
}
