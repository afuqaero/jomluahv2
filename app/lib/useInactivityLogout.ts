"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { neon as neon } from "./neonClient";

// After this much time with no user activity, sign the user out automatically.
// Protects private journal/chat data on devices left unattended.
export const INACTIVITY_TIMEOUT_MS = 2 * 60 * 1000;
// Disabled by default while functional testing is in progress. Re-enable by
// setting NEXT_PUBLIC_ENABLE_INACTIVITY_LOGOUT=true in the deployment env.
const INACTIVITY_LOGOUT_ENABLED = process.env.NEXT_PUBLIC_ENABLE_INACTIVITY_LOGOUT === "true";

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"] as const;

/** Signs the user out and redirects to /login after a period of inactivity. */
export function useInactivityLogout(
  timeoutMs: number = INACTIVITY_TIMEOUT_MS,
  loginPath = "/login?reason=timeout",
) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!INACTIVITY_LOGOUT_ENABLED) return;

    const logout = async () => {
      document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
      await neon.auth.signOut();
      router.replace(loginPath);
    };

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(logout, timeoutMs);
    };

    resetTimer();
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, resetTimer));

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [router, timeoutMs, loginPath]);
}
