import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });
  const { data, error } = await db.from("safety_alert_consents")
    .select("share_enabled, consented_at, revoked_at")
    .eq("student_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Safety alert settings could not be loaded." }, { status: 500, headers });
  return NextResponse.json({ consent: data ?? { share_enabled: false } }, { headers });
}

export async function PUT() {
  return setConsent(true);
}

export async function DELETE() {
  return setConsent(false);
}

async function setConsent(enabled: boolean) {
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });
  const { data, error } = await db.rpc("student_set_safety_alert_consent", { p_share_enabled: enabled });
  if (error) {
    const forbidden = /only students/i.test(error.message || "");
    return NextResponse.json({ error: forbidden ? "Only student accounts can manage this setting." : "Safety alert settings could not be saved." }, { status: forbidden ? 403 : 500, headers });
  }
  return NextResponse.json({ consent: Array.isArray(data) ? data[0] ?? null : data ?? null }, { headers });
}
