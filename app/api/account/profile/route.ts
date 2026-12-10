import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const debug = new URL(request.url).searchParams.get("debug") === "1";
  const db = await createRouteNeonClient();
  const { data: { user }, error: sessionError } = await db.auth.getUser();
  if (sessionError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  const { data: profile, error } = await db.from("profiles")
    .select("id, email, role, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Could not load the signed-in user's profile:", { userId: user.id, error: error.message });
    return NextResponse.json({
      error: "Profile could not be verified.",
      ...(debug ? { detail: error.message } : {}),
    }, { status: 500, headers });
  }

  return NextResponse.json({ profile: profile ?? null }, { headers });
}
