import { NextResponse, type NextRequest } from "next/server";
import { auth } from "./app/lib/auth/server";
import { issue, sessionName, staffCookie, valid } from "./app/lib/staffSession";

const PROTECTED_ROUTES = ["/moodanalysis", "/journal", "/ideaboard", "/chat", "/memories", "/onboarding", "/counselor", "/admin"];
const protectWithNeonAuth = auth.middleware({ loginUrl: "/login" });
const protectCounselorWithNeonAuth = auth.middleware({ loginUrl: "/counselor/login" });
const protectAdminWithNeonAuth = auth.middleware({ loginUrl: "/admin/login" });

/**
 * Neon Auth validates protected routes and refreshes its signed session cookie.
 * The lightweight onboarding cookie remains an application-only routing hint;
 * authorization is still enforced by Neon Auth and PostgreSQL RLS.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const api = pathname.match(/^\/api\/(admin|counselor)(?:\/|$)/);
  if (api && !valid(request, api[1] === "admin" ? "admin" : "counselor", "active")) {
    return NextResponse.json({ error: "Sign in again to continue." }, { status: 401 });
  }
  if (/^\/(admin|counselor)\/?$/.test(pathname)) {
    const role = pathname.startsWith("/admin") ? "admin" : "counselor";
    if (!valid(request, role, "enter")) {
      const redirect = NextResponse.redirect(new URL("/" + role + "/login", request.url));
      redirect.cookies.delete(staffCookie);
      return redirect;
    }
    const response = NextResponse.next();
    issue(response, request.cookies.get(sessionName)!.value, role, "active");
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (pathname === "/journal-redesign" || pathname.startsWith("/journal-redesign/")) {
    return NextResponse.next({ request });
  }
  const isCounselorAuthRoute = pathname === "/counselor/login" || pathname === "/counselor/register";
  const isAdminAuthRoute = pathname === "/admin/login";
  const isProtectedRoute = !isCounselorAuthRoute && !isAdminAuthRoute && PROTECTED_ROUTES.some((route) => pathname.startsWith(route));

  if (!isProtectedRoute) {
    return NextResponse.next({ request });
  }

  const authResponse = await (pathname.startsWith("/admin") ? protectAdminWithNeonAuth : pathname.startsWith("/counselor") ? protectCounselorWithNeonAuth : protectWithNeonAuth)(request);
  if (authResponse.headers.has("location")) {
    // Keep the originally requested protected page so a successful sign-in
    // returns the user to Companion AI (or whichever page they opened).
    const loginUrl = new URL(authResponse.headers.get("location")!, request.url);
    if (!loginUrl.searchParams.has("redirectTo")) {
      loginUrl.searchParams.set("redirectTo", `${request.nextUrl.pathname}${request.nextUrl.search}`);
      authResponse.headers.set("location", loginUrl.toString());
    }
    return authResponse;
  }

  const onboardingCompleted = request.cookies.get("jl_ob")?.value === "1";
  const hasResetParam = request.nextUrl.searchParams.get("reset") === "true";

  if (pathname === "/onboarding" && onboardingCompleted && !hasResetParam) {
    return NextResponse.redirect(new URL("/moodanalysis", request.url));
  }

  const isStaffRoute = pathname.startsWith("/counselor") || pathname.startsWith("/admin");
  if (!onboardingCompleted && pathname !== "/onboarding" && !isStaffRoute) {
    return NextResponse.redirect(new URL("/onboarding", request.url));
  }

  return authResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth|.*\\..*).*)"],
};
