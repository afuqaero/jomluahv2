import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };

/** The counsellor assigned to the signed-in student, or null when nobody is assigned yet. */
export async function GET(request: Request) {
  const refused = rejectUntrustedOrigin(request);
  if (refused) return refused;
  const db = await createRouteNeonClient();
  const { data: { user }, error: sessionError } = await db.auth.getUser();
  if (sessionError || !user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const { data, error } = await db.rpc("student_get_counselor", {});
  if (error) {
    console.error("Could not load the assigned counsellor:", error.message);
    return NextResponse.json({ error: "Your counsellor could not be loaded." }, { status: 500, headers });
  }
  const row = (data as { counselor_name: string | null }[] | null)?.[0];
  return NextResponse.json({ counselor: row ? { name: row.counselor_name?.trim() || "Name not set" } : null }, { headers });
}
