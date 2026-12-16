import { NextResponse } from "next/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const db = await createRouteNeonClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers });

  const { data, error } = await db.rpc("counselor_list_safety_alerts", {});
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

  const body = await request.json().catch(() => ({}));
  const alertId = typeof body.alertId === "string" ? body.alertId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(alertId)) {
    return NextResponse.json({ error: "Choose a valid alert." }, { status: 400, headers });
  }

  const { data, error } = await db.rpc("counselor_acknowledge_safety_alert", { p_alert_id: alertId });
  if (error) {
    const forbidden = /counselor access required/i.test(error.message || "");
    return NextResponse.json({ error: forbidden ? "Counsellor access is required." : "The alert could not be acknowledged." }, { status: forbidden ? 403 : 500, headers });
  }
  if (!data) return NextResponse.json({ error: "This alert is no longer open." }, { status: 404, headers });
  return NextResponse.json({ acknowledged: true }, { headers });
}
