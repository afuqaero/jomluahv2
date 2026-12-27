import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";
import { parseOnboardingProfile, type OnboardingProfile } from "../../../lib/onboardingProfile";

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

type RouteClient = Awaited<ReturnType<typeof createRouteNeonClient>>;

const emptyProfile: OnboardingProfile = { age: null, gender: null, mental_history: [], goals: [] };

// Onboarding saves these answers to profiles, so read them from there instead of
// keeping a second copy that could drift.
async function loadProfile(neon: RouteClient, user: { id: string; name?: string | null }) {
  const { data, error } = await neon.from("profiles")
    .select("full_name, age, gender, mental_history, goals")
    .eq("id", user.id).maybeSingle();
  if (error) console.error("Could not load onboarding answers:", error.message);
  return {
    registeredName: String(data?.full_name || user.name || "").trim(),
    profile: data
      ? { age: data.age, gender: data.gender, mental_history: data.mental_history ?? [], goals: data.goals ?? [] }
      : emptyProfile,
    failed: Boolean(error),
  };
}

function withProfile(preferences: Record<string, unknown>, loaded: Awaited<ReturnType<typeof loadProfile>>) {
  return {
    ...preferences,
    display_name: preferences.display_name || loaded.registeredName,
    // Leave the answers out when they could not be read, so the form does not
    // show blanks that a save would then write over the real answers.
    ...(loaded.failed ? {} : loaded.profile),
  };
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

  const [{ data, error }, loadedProfile] = await Promise.all([
    neon.from("ai_preferences")
      .select(extendedPreferenceColumns)
      .eq("user_id", user.id).maybeSingle(),
    loadProfile(neon, user),
  ]);
  if (error) {
    if (isSchemaMismatch(error)) {
      const fallback = await neon.from("ai_preferences")
        .select(basePreferenceColumns)
        .eq("user_id", user.id).maybeSingle();
      if (!fallback.error) {
        return NextResponse.json({ preferences: withProfile({ ...defaultPreferences, ...(fallback.data ?? {}) }, loadedProfile) }, { headers: noStoreHeaders });
      }
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: noStoreHeaders });
  }

  return NextResponse.json({
    preferences: withProfile(data || defaultPreferences, loadedProfile),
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
  const { values: profileValues, error: profileInputError } = parseOnboardingProfile(body);
  if (profileInputError) {
    return NextResponse.json({ error: profileInputError }, { status: 400, headers: noStoreHeaders });
  }
  const hasProfileValues = Object.keys(profileValues).length > 0;
  if (!hasProfileValues && memoryEnabled === undefined && journalRagEnabled === undefined && contextProfile === undefined && displayName === undefined && occupation === undefined && aboutUser === undefined && customInstructions === undefined) {
    return NextResponse.json({ error: "No valid preference supplied" }, { status: 400, headers: noStoreHeaders });
  }

  if (hasProfileValues) {
    const { error: profileError } = await neon.from("profiles")
      .update(profileValues).eq("id", user.id).select("id").single();
    if (profileError) {
      console.error("Could not save onboarding answers:", profileError.message);
      return NextResponse.json({ error: "Could not save your details. Please try again." }, { status: 500, headers: noStoreHeaders });
    }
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
    return NextResponse.json({ preferences: { ...defaultPreferences, ...(baseData ?? {}), ...profileValues } }, { headers: noStoreHeaders });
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
  return NextResponse.json({ preferences: { ...data, ...profileValues } }, { headers: noStoreHeaders });
}
