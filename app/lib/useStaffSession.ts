"use client";

import { useCallback, useEffect, useRef } from "react";
import { clearChatEncryptionKeys } from "./chatEncryption";
import type { StaffRole } from "./staffSession";
import { IDLE_TIMEOUT_MS } from "./sessionTimeout";

function send(role: StaffRole, action: string, credentials?: { email: string; password: string }) {
  return fetch("/api/staff/session", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role, action, ...credentials }),
    cache: "no-store", signal: AbortSignal.timeout(12000),
  });
}

export async function staffLogin(role: StaffRole, email: string, password: string) {
  const login = await send(role, "login", { email, password });
  if (!login.ok) throw new Error(login.status === 401 ? "Incorrect email or password." : "Sign-in failed. Please try again.");
  try {
    const access = await send(role, "activate");
    if (!access.ok) throw new Error(access.status === 403
      ? "This account does not have access to this portal."
      : "Unable to verify access. Please try again.");
    window.location.replace("/" + role);
  } catch (error) {
    await send(role, "logout").catch(() => undefined);
    throw error;
  }
}

export function useStaffSession(role: StaffRole) {
  const locked = useRef(false);
  const logout = useCallback(async (timeout = false) => {
    if (locked.current) return;
    locked.current = true;
    document.documentElement.style.visibility = "hidden";
    document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
    clearChatEncryptionKeys();
    const result = await send(role, "logout").catch(() => null);
    const reason = !result?.ok ? "?reason=unconfirmed" : timeout ? "?reason=timeout" : "";
    window.location.replace("/" + role + "/login" + reason);
  }, [role]);

  useEffect(() => {
    let last = Date.now();
    let sent = last;
    let timer: ReturnType<typeof setTimeout>;
    let pending: ReturnType<typeof setTimeout>;
    const renew = () => {
      if (locked.current || Date.now() - last >= IDLE_TIMEOUT_MS) return;
      sent = Date.now();
      void send(role, "activity").then(response => {
        // Only a clear refusal ends the session, not a server hiccup.
        if (response.status === 401 || response.status === 403) void logout(true);
        else if (!response.ok) throw new Error("Session could not be renewed");
      }).catch(() => {
        // The connection dropped, which says nothing about access. Try again soon.
        // The server still ends the session itself after the same idle limit.
        clearTimeout(pending);
        pending = setTimeout(renew, 5000);
      });
    };
    const check = () => {
      if (Date.now() - last >= IDLE_TIMEOUT_MS) void logout(true);
    };
    const activity = (event: Event) => {
      check();
      if (!event.isTrusted || locked.current) return;
      last = Date.now();
      clearTimeout(timer);
      timer = setTimeout(check, IDLE_TIMEOUT_MS);
      clearTimeout(pending);
      if (last - sent >= 10000) renew();
      else pending = setTimeout(renew, 500);
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.replace("/" + role + "/login");
    };
    const hide = () => { document.documentElement.style.visibility = "hidden"; };
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "touchmove"];
    timer = setTimeout(check, IDLE_TIMEOUT_MS);
    events.forEach(name => window.addEventListener(name, activity));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      clearTimeout(timer);
      clearTimeout(pending);
      events.forEach(name => window.removeEventListener(name, activity));
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, [logout, role]);
  return () => void logout();
}
