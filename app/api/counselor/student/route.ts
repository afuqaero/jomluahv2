import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const refused = rejectUntrustedOrigin(request);
  if (refused) return refused;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const studentId = new URL(request.url).searchParams.get("studentId") || "";
  if (!uuid.test(studentId)) return NextResponse.json({ error: "Choose a student." }, { status: 400, headers });

  const { data, error } = await db.rpc("counselor_get_student_details", { p_student_id: studentId });
  if (error) {
    if (/not assigned|access required/i.test(error.message || "")) {
      return NextResponse.json({ error: "This student is not assigned to you." }, { status: 403, headers });
    }
    console.error("Could not load student details:", error.message);
    return NextResponse.json({ error: "Student details could not be loaded." }, { status: 500, headers });
  }
  return NextResponse.json({ student: data?.[0] ?? null }, { headers });
}
