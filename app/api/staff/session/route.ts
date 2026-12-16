import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../lib/auth/server";
import { createRouteNeonClient } from "../../../lib/serverNeon";
import { issue, sessionName, staffCookie, valid } from "../../../lib/staffSession";
import { rejectUntrustedOrigin } from "../../../lib/apiSecurity";

function reply(status = 200) {
  return NextResponse.json({ ok: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const originResponse = rejectUntrustedOrigin(request);
  if (originResponse) return originResponse;
  const expectedOrigin = request.nextUrl.protocol + "//" + request.headers.get("host");
  if (request.headers.get("origin") !== expectedOrigin ||
      !request.headers.get("content-type")?.startsWith("application/json")) return reply(403);
  const body = await request.json().catch(() => null);
  const role = body?.role;
  if (role !== "admin" && role !== "counselor") return reply(400);
  const jar = await cookies();
  const token = request.cookies.get(sessionName)?.value;
  const response = reply();
  if (body.action === "logout") {
    let ok = false;
    try { ok = !(await auth.signOut()).error; } catch { /* Always clear local access. */ }
    for (const cookie of jar.getAll()) {
      if (cookie.name.startsWith("__Secure-neon-auth.")) {
        jar.set(cookie.name, "", { secure: true, httpOnly: true, path: "/", maxAge: 0 });
      }
    }
    jar.delete(staffCookie);
    return reply(ok ? 200 : 502);
  }
  if (body.action === "login") {
    if (typeof body.email !== "string" || typeof body.password !== "string") return reply(400);
    const result = await auth.signIn.email({ email: body.email.trim(), password: body.password, rememberMe: false });
    const fresh = jar.get(sessionName)?.value;
    if (result.error || !result.data || !fresh || fresh === token) return reply(401);
    issue(response, fresh, role, "pending");
    return response;
  }
  if (body.action === "activity" && token && valid(request, role, "active")) {
    issue(response, token, role, "active");
    return response;
  }
  if (body.action !== "activate" || !token || !valid(request, role, "pending")) return reply(401);
  // This request carries the new browser cookies, even after switching accounts.
  const db = await createRouteNeonClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (!user || error) return reply(503);
  const profile = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile.error) return reply(503);
  if (profile.data?.role !== role) return reply(403);
  issue(response, token, role, "enter");
  return response;
}
