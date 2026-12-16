import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { callChatProvider } from "../../../lib/chatProviderClient";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

export async function POST(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const neon = await createRouteNeonClient();
  const { data: { user } } = await neon.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const messages = Array.isArray(body?.messages)
    ? body.messages
      .filter((message: unknown): message is { sender: string; text: string } => (
        !!message && typeof message === "object" &&
        (message as { sender?: unknown }).sender !== undefined &&
        typeof (message as { text?: unknown }).text === "string"
      ))
      .slice(-12)
      .map((message: { sender: string; text: string }) => `${message.sender === "user" ? "User" : "JomLuah"}: ${message.text.slice(0, 1000)}`)
      .join("\n")
    : "";
  if (!messages) return NextResponse.json({ error: "Conversation messages are required" }, { status: 400 });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await callChatProvider([
      {
        role: "system",
        content: "Create a short, simple title for this emotional-support conversation. Return only 2-5 words, no quotes, no punctuation at the end, and do not use the user's name. Use the main topic, not a generic greeting or a full sentence.",
      },
      { role: "user", content: messages },
    ], { purpose: "summary", maxTokens: 24 }, controller.signal);
    const rawTitle = response.choices?.[0]?.message?.content?.trim().replace(/^['"`]+|['"`]+$/g, "").replace(/[.!?]+$/, "");
    const title = rawTitle?.split(/\s+/).slice(0, 5).join(" ").slice(0, 56);
    if (!title) return NextResponse.json({ error: "Could not generate a title" }, { status: 502 });
    return NextResponse.json({ title });
  } catch (error) {
    console.error("Chat title generation failed", error);
    return NextResponse.json({ error: "Could not generate a title" }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
