import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { IDLE_TIMEOUT_MS } from "./sessionTimeout";

export type StaffRole = "admin" | "counselor";
export const sessionName = "__Secure-neon-auth.session_token";
export const staffCookie = "jl_staff";
type Stage = "pending" | "enter" | "active";

function sign(token: string, payload: string) {
  return createHmac("sha256", process.env.NEON_AUTH_COOKIE_SECRET!)
    .update("staff:" + payload + ":" + token).digest("hex");
}

export function issue(response: NextResponse, token: string, role: StaffRole, stage: Stage) {
  const payload = [role, stage, Date.now() + IDLE_TIMEOUT_MS].join(".");
  response.cookies.set(staffCookie, payload + "." + sign(token, payload), {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: IDLE_TIMEOUT_MS / 1000,
  });
}

export function valid(request: NextRequest, role: StaffRole, stage: Stage) {
  const token = request.cookies.get(sessionName)?.value;
  const parts = request.cookies.get(staffCookie)?.value.split(".");
  if (!token || !parts || parts.length !== 4) return false;
  const [portal, state, expiry, signature] = parts;
  if (portal !== role || state !== stage || !(Number(expiry) > Date.now())) return false;
  const expected = sign(token, parts.slice(0, 3).join("."));
  return /^[a-f0-9]{64}$/.test(signature) && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
