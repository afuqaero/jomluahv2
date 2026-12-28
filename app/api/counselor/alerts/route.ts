import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";
import { parseAlertUpdate } from "../../../lib/alertCases";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const { data, error } = await db.rpc("counselor_list_alert_cases", {});
  if (error) {
    const forbidden = /counselor access required/i.test(error.message || "");
    return NextResponse.json({ error: forbidden ? "Counsellor access is required." : "Safety alerts could not be loaded." }, { status: forbidden ? 403 : 500, headers });
  }
  return NextResponse.json({ alerts: data ?? [] }, { headers });
}

export async function PATCH(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const body = await request.json().catch(() => null) ?? {};
  const alertId = typeof body.alertId === "string" ? body.alertId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(alertId)) {
    return NextResponse.json({ error: "Choose a valid alert." }, { status: 400, headers });
  }
  const parsed = parseAlertUpdate(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers });
  const { update } = parsed;

  const { data, error } = await db.rpc("counselor_update_alert_case", {
    p_alert_id: alertId,
    p_action: update.action,
    p_contact_with: update.action === "contact" ? update.contactWith : null,
    p_outcome: update.action === "contact" ? update.outcome : null,
    p_note: "note" in update ? update.note : null,
    p_resolution: update.action === "resolve" ? update.resolution : null,
    p_follow_up_on: "followUpOn" in update ? update.followUpOn : null,
  });
  if (error) {
    const message = error.message || "";
    if (/record a contact before/i.test(message)) {
      return NextResponse.json({ error: "Record that you spoke to someone before you resolve this alert." }, { status: 409, headers });
    }
    const forbidden = /counselor access required/i.test(message);
    return NextResponse.json({ error: forbidden ? "Counsellor access is required." : "The alert could not be updated. Please try again." }, { status: forbidden ? 403 : 500, headers });
  }
  if (!data) return NextResponse.json({ error: "This alert is already closed, or the student is no longer assigned to you." }, { status: 404, headers });
  return NextResponse.json({ updated: true }, { headers });
}
