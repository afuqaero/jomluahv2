import { NextResponse } from "next/server";
import { enforceChatRateLimit, rejectUntrustedOrigin } from "../../../lib/apiSecurity";
import { formatDraftTurns, journalDraftPrompt, normaliseDraftTurns, parseJournalDraft } from "../../../lib/chatJournalDraft";
import { callChatProvider } from "../../../lib/chatProviderClient";
import { createRouteNeonClient } from "../../../lib/serverNeon";

// Writes a draft only. Nothing is saved until the student approves it.
export async function POST(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = await enforceChatRateLimit(ip);
  if (!rate.allowed) return NextResponse.json({ error: "Too many requests. Please try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });

  const neon = await createRouteNeonClient();
  const { data: { user } } = await neon.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const turns = normaliseDraftTurns(body?.messages);
  if (!turns.some((turn) => turn.sender === "user")) {
    return NextResponse.json({ error: "Conversation messages are required" }, { status: 400 });
  }

  try {
    const response = await callChatProvider([
      { role: "system", content: journalDraftPrompt },
      { role: "user", content: formatDraftTurns(turns) },
    ], { purpose: "summary", maxTokens: 700 }, AbortSignal.any([request.signal, AbortSignal.timeout(25_000)]));
    const draft = parseJournalDraft(response.choices?.[0]?.message?.content);
    if (!draft) return NextResponse.json({ error: "Could not write a draft" }, { status: 502 });
    return NextResponse.json(draft);
  } catch {
    console.error("Journal draft generation failed");
    return NextResponse.json({ error: "Could not write a draft" }, { status: 502 });
  }
}
