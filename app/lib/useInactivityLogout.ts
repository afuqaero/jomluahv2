"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { neon as neon } from "./neonClient";
import { clearChatEncryptionKeys } from "./chatEncryption";
import { IDLE_TIMEOUT_MS } from "./sessionTimeout";

// After 5 minutes with no user activity, sign the user out automatically.
// Protects private journal/chat data on devices left unattended.
export const INACTIVITY_TIMEOUT_MS = IDLE_TIMEOUT_MS;

const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"] as const;

/** Signs the user out and redirects to /login after a period of inactivity. */
export function useInactivityLogout(
  timeoutMs: number = INACTIVITY_TIMEOUT_MS,
  loginPath = "/login?reason=timeout",
) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    const logout = async () => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;
      document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "__Secure-neon-auth.session_token=; path=/; max-age=0; Secure; SameSite=Lax";
      document.cookie = "neon-auth.session_token=; path=/; max-age=0; SameSite=Lax";
      clearChatEncryptionKeys();
      try {
        await Promise.race([
          neon.auth.signOut(),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Sign out timed out")), 3000)),
        ]);
      } catch {
        // Expired local session cookies are cleared below even if network sign-out fails.
      } finally {
        for (const key of Object.keys(localStorage)) {
          if (/session|token|auth|jl_ob/i.test(key)) localStorage.removeItem(key);
        }
        router.replace(loginPath);
      }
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
