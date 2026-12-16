import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const { data, error } = await db.rpc("counselor_list_students", {});
  if (error) {
    if (error.code === "PGRST202") {
      return NextResponse.json(
        { error: "Counsellor roster is not visible in the Neon Data API. Apply migration 018_counselor_assigned_student_scope.sql to the production branch, then refresh the schema cache under Postgres database → Data API." },
        { status: 503, headers }
      );
    }
    const forbidden = /counselor access required/i.test(error.message || "");
    return NextResponse.json(
      { error: forbidden ? "Counsellor access is required." : "Internal server error" },
      { status: forbidden ? 403 : 500, headers }
    );
  }
  return NextResponse.json({ students: data ?? [] }, { headers });
}
