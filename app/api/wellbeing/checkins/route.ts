import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const params = new URL(request.url).searchParams;
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  if (!datePattern.test(from) || !datePattern.test(to) || to < from) {
    return NextResponse.json({ error: "Choose a valid date range." }, { status: 400, headers });
  }

  const { data, error } = await db.from("mood_checkins")
    .select("checkin_date, period, mood_score, mood_label, submitted_at")
    .eq("student_id", user.id)
    .gte("checkin_date", from)
    .lte("checkin_date", to)
    .order("checkin_date", { ascending: true });
  if (error) return NextResponse.json({ error: "Your mood check-ins could not be loaded." }, { status: 500, headers });
  return NextResponse.json({ checkins: data ?? [] }, { headers });
}

export async function POST(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const body = await request.json().catch(() => ({}));
  const checkinDate = typeof body.checkinDate === "string" ? body.checkinDate : "";
  const period = body.period === "morning" || body.period === "evening" ? body.period : "";
  const moodScore = Number(body.moodScore);
  const moodScores: Record<string, number> = { Happy: 5, Good: 4, Okay: 3, Sad: 2 };
  const suppliedMoodLabel = typeof body.moodLabel === "string" ? body.moodLabel : "";
  if (suppliedMoodLabel && moodScores[suppliedMoodLabel] !== moodScore) {
    return NextResponse.json({ error: "Mood label and score must match." }, { status: 400, headers });
  }
  const moodLabel = suppliedMoodLabel || (moodScore === 5 ? "Happy" : moodScore === 4 ? "Good" : moodScore === 3 ? "Okay" : "Sad");
  if (!datePattern.test(checkinDate) || !period || !Number.isInteger(moodScore) || moodScore < 1 || moodScore > 5) {
    return NextResponse.json({ error: "Choose morning or evening and a mood score from 1 to 5." }, { status: 400, headers });
  }

  const { data, error } = await db.from("mood_checkins").upsert({
    student_id: user.id,
    checkin_date: checkinDate,
    period,
    mood_score: moodScore,
    mood_label: moodLabel,
  }, { onConflict: "student_id,checkin_date,period" })
    .select("checkin_date, period, mood_score, mood_label, submitted_at")
    .single();
  if (error) {
    const forbidden = /row-level security|permission denied|42501/i.test(error.message || "");
    return NextResponse.json(
      { error: forbidden ? "Only student accounts can submit mood check-ins." : "Your mood check-in could not be saved." },
      { status: forbidden ? 403 : 500, headers }
    );
  }
  return NextResponse.json({ checkin: data }, { status: 201, headers });
}

export async function DELETE(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const params = new URL(request.url).searchParams;
  const date = params.get("date") || "";
  const period = params.get("period") || "";
  if (!datePattern.test(date) || (period !== "morning" && period !== "evening")) {
    return NextResponse.json({ error: "Choose a valid check-in." }, { status: 400, headers });
  }

  const { error } = await db.from("mood_checkins")
    .delete()
    .eq("student_id", user.id)
    .eq("checkin_date", date)
    .eq("period", period);
  if (error) return NextResponse.json({ error: "Your mood check-in could not be removed." }, { status: 500, headers });
  return NextResponse.json({ removed: true }, { headers });
}
