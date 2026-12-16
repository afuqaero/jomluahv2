import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const noStoreHeaders = { "Cache-Control": "private, no-store" };
const contextProfiles = new Set(["quick", "balanced", "deep"]);
const extendedPreferenceColumns = "memory_enabled, journal_rag_enabled, context_profile, display_name, occupation, about_user, custom_instructions, updated_at";
const basePreferenceColumns = "memory_enabled, journal_rag_enabled";
const defaultPreferences = {
  memory_enabled: true,
  journal_rag_enabled: true,
  context_profile: "balanced",
  display_name: "",
  occupation: "",
  about_user: "",
  custom_instructions: "",
  updated_at: null,
};

function normaliseContextProfile(value: unknown) {
  return typeof value === "string" && contextProfiles.has(value) ? value : undefined;
}

function normaliseText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : undefined;
}

function isSchemaMismatch(error: { message?: string } | null) {
  const message = error?.message ?? "";
  return /PGRST204|column .* does not exist|schema cache/i.test(message);
}

async function authenticatedClient() {
  const neon = await createRouteNeonClient();
  const { data: { user } } = await neon.auth.getUser();
  return { neon, user };
}

export async function GET(req: Request) {
  const originResponse = rejectUntrustedOrigin(req);
  if (originResponse) return originResponse;
  const { neon, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders });

  const { data, error } = await neon.from("ai_preferences")
    .select(extendedPreferenceColumns)
    .eq("user_id", user.id).maybeSingle();
  if (error) {
    if (isSchemaMismatch(error)) {
      const fallback = await neon.from("ai_preferences")
        .select(basePreferenceColumns)
        .eq("user_id", user.id).maybeSingle();
      if (!fallback.error) {
        return NextResponse.json({ preferences: { ...defaultPreferences, ...(fallback.data ?? {}) } }, { headers: noStoreHeaders });
      }
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
  }

  return NextResponse.json({
    preferences: data || defaultPreferences,
  }, { headers: noStoreHeaders });
}

export async function PATCH(req: Request) {
  const originResponse = rejectUntrustedOrigin(req);
  if (originResponse) return originResponse;
  const { neon, user } = await authenticatedClient();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders });

  const body = await req.json().catch(() => ({}));
  const memoryEnabled = typeof body.memory_enabled === "boolean" ? body.memory_enabled : undefined;
  const journalRagEnabled = typeof body.journal_rag_enabled === "boolean" ? body.journal_rag_enabled : undefined;
  const contextProfile = normaliseContextProfile(body.context_profile);
  const displayName = normaliseText(body.display_name, 120);
  const occupation = normaliseText(body.occupation, 160);
  const aboutUser = normaliseText(body.about_user, 1200);
  const customInstructions = normaliseText(body.custom_instructions, 2000);
  if (memoryEnabled === undefined && journalRagEnabled === undefined && contextProfile === undefined && displayName === undefined && occupation === undefined && aboutUser === undefined && customInstructions === undefined) {
    return NextResponse.json({ error: "No valid preference supplied" }, { status: 400, headers: noStoreHeaders });
  }

  const { data: current, error: currentError } = await neon.from("ai_preferences")
    .select(extendedPreferenceColumns)
    .eq("user_id", user.id).maybeSingle();
  if (currentError && !isSchemaMismatch(currentError)) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
  }

  if (currentError && isSchemaMismatch(currentError)) {
    const { data: baseCurrent, error: baseCurrentError } = await neon.from("ai_preferences")
      .select(basePreferenceColumns)
      .eq("user_id", user.id).maybeSingle();
    if (baseCurrentError) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
    }
    const { data: baseData, error: baseError } = await neon.from("ai_preferences").upsert({
      user_id: user.id,
      memory_enabled: memoryEnabled ?? baseCurrent?.memory_enabled ?? true,
      journal_rag_enabled: journalRagEnabled ?? baseCurrent?.journal_rag_enabled ?? true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" }).select(basePreferenceColumns).single();
    if (baseError) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
    }
    return NextResponse.json({ preferences: { ...defaultPreferences, ...(baseData ?? {}) } }, { headers: noStoreHeaders });
  }

  const { data, error } = await neon.from("ai_preferences").upsert({
    user_id: user.id,
    memory_enabled: memoryEnabled ?? current?.memory_enabled ?? true,
    journal_rag_enabled: journalRagEnabled ?? current?.journal_rag_enabled ?? true,
    context_profile: contextProfile ?? current?.context_profile ?? "balanced",
    display_name: displayName ?? current?.display_name ?? "",
    occupation: occupation ?? current?.occupation ?? "",
    about_user: aboutUser ?? current?.about_user ?? "",
    custom_instructions: customInstructions ?? current?.custom_instructions ?? "",
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" }).select(extendedPreferenceColumns).single();

  if (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
  }
  return NextResponse.json({ preferences: data }, { headers: noStoreHeaders });
}
