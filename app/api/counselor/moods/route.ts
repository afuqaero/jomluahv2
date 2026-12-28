import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";
import { toDate, dayStamp } from "../../../lib/moodSummary";

const headers = { "Cache-Control": "private, no-store" };
const DAYS = 30;

/** The last 30 days of mood check-ins for every assigned student, for the overview. */
export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  // The browser says which day it is, because the server runs in another time zone.
  const to = new URL(request.url).searchParams.get("to") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(to) || dayStamp(toDate(to)) !== to) return NextResponse.json({ error: "Choose a valid date." }, { status: 400, headers });
  const last = toDate(to);
  const from = dayStamp(new Date(last.getFullYear(), last.getMonth(), last.getDate() - DAYS + 1));

  const { data: roster, error } = await db.rpc("counselor_list_students", {});
  if (error) {
    const forbidden = /counselor access required/i.test(error.message || "");
    return NextResponse.json({ error: forbidden ? "Counsellor access is required." : "Student moods could not be loaded." }, { status: forbidden ? 403 : 500, headers });
  }

  const students = (roster ?? []) as { student_id: string }[];
  const moods: Record<string, unknown[]> = {};
  for (let index = 0; index < students.length; index += 5) {
    const batch = await Promise.all(students.slice(index, index + 5).map(async ({ student_id }) => {
      const result = await db.rpc("counselor_get_mood_checkins", { p_student_id: student_id, p_from: from, p_to: to });
      return { student_id, ...result };
    }));
    if (batch.some((result) => result.error)) return NextResponse.json({ error: "Student moods could not be loaded." }, { status: 500, headers });
    for (const { student_id, data } of batch) moods[student_id] = data ?? [];
  }
  return NextResponse.json({ from, to, moods }, { headers });
}
