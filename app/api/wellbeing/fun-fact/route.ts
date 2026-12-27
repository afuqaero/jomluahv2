import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { callChatProvider } from "../../../lib/chatProviderClient";
import { backupFact, cleanFact, factSlot, factTopic } from "../../../lib/funFact";

// Asked once per 12-hour slot and shared by every student. Nothing about a student is sent.
const generate = unstable_cache(async (slot: number) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await callChatProvider([
      { role: "system", content: "You write one fun fact about everyday mental wellbeing for university students. Use only well-established, widely accepted knowledge. One sentence in simple English, under 18 words. No numbers or statistics, no medical advice, no mention of illness, medication or self-harm. Return only the sentence." },
      { role: "user", content: `Topic: ${factTopic(slot)}` },
    ], { purpose: "summary", maxTokens: 60 }, controller.signal);
    const fact = cleanFact(response.choices?.[0]?.message?.content);
    // Throwing keeps a bad answer out of the cache.
    if (!fact) throw new Error("Unusable fun fact");
    return fact;
  } finally {
    clearTimeout(timeout);
  }
}, ["wellbeing-fun-fact"], { revalidate: 12 * 3600 });

export async function GET() {
  const neon = await createRouteNeonClient();
  const { data: { user } } = await neon.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const slot = factSlot();
  try {
    return NextResponse.json({ fact: await generate(slot) });
  } catch (error) {
    console.error("Fun fact generation failed", error);
    return NextResponse.json({ fact: backupFact(slot) });
  }
}
