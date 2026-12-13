import { NextRequest, NextResponse } from "next/server";
import { aiService, type ChatMessage } from "@/lib/services/ai";

export const runtime = "nodejs";

export { corsPreflight as OPTIONS } from "@/lib/api/cors";

const FALLBACK_SUGGESTIONS = [
  "what's his current tech stack?",
  "what project is he proudest of?",
  "is he open to work?",
];

export async function POST(req: NextRequest) {
  if (!aiService.isConfigured()) {
    return NextResponse.json({ suggestions: FALLBACK_SUGGESTIONS });
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ suggestions: FALLBACK_SUGGESTIONS });
  }

  const recent = (body.messages ?? []).slice(-6);
  if (recent.length === 0) {
    return NextResponse.json({ suggestions: FALLBACK_SUGGESTIONS });
  }

  const suggestions = await aiService.generateSuggestions(recent);

  return NextResponse.json({
    suggestions: suggestions.length === 3 ? suggestions : FALLBACK_SUGGESTIONS,
  });
}
