import { NextResponse } from "next/server";

export function rejectUntrustedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  // The app's own origin is always trusted, so browser sign-in keeps working
  // even when ALLOWED_ORIGIN is unset. ALLOWED_ORIGIN adds extra origins.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const allowed = process.env.ALLOWED_ORIGIN?.split(",").map((value) => value.trim()).filter(Boolean) ?? [];
  if (host) allowed.push(`${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`);
  if (process.env.VERCEL_URL) allowed.push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) allowed.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (allowed.includes(origin)) return null;
  return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
}
