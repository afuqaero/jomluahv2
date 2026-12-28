import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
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
    return NextResponse.json({ error: "Profile could not be verified." }, { status: 500, headers });
  }

  // Students who joined before contact details existed are asked for them once.
  let detailsMissing = false;
  if (profile?.role === "user" && profile.onboarding_completed) {
    const { data: details, error: detailsError } = await db.from("student_details").select("student_id").eq("student_id", user.id).maybeSingle();
    if (detailsError) console.error("Could not check contact details:", detailsError.message);
    else detailsMissing = !details;
  }

  return NextResponse.json({ profile: profile ?? null, detailsMissing }, { headers });
}
