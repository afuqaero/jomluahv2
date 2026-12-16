"use client";

import React, { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CircleNotch, Eye, EyeSlash, GoogleLogo } from "@phosphor-icons/react";
import { neon as neon, syncPendingProfile } from "../lib/neonClient";
import { clearChatEncryptionKeys, unlockChatForLogin } from "../lib/chatEncryption";
import {
  googleAccountConflictMessage,
  isGoogleAccountConflict,
} from "../lib/authMethodPolicy";
import { CompanionDoodle } from "../components/CompanionDoodles";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}

function CuteRobotFace({ className }: { className?: string }) {
  return (
    <div className={`relative w-28 h-28 rounded-full bg-white flex items-center justify-center shadow-lg ${className}`}>
      <svg viewBox="0 0 100 100" className="w-20 h-20">
        {/* Robot Head Base */}
        <rect x="20" y="25" width="60" height="55" rx="26" fill="#f3f4f6" />
        <rect x="23" y="28" width="54" height="49" rx="23" fill="#ffffff" />
        {/* Gray top helmet strip */}
        <path d="M 23 42 A 23 23 0 0 1 77 42 Z" fill="#e5e7eb" />
        <line x1="50" y1="28" x2="50" y2="42" stroke="#d1d5db" strokeWidth="2" />
        {/* Antenna */}
        <circle cx="50" cy="18" r="4" fill="#fbbf24" />
        <line x1="50" y1="18" x2="50" y2="25" stroke="#fbbf24" strokeWidth="2" />
        {/* Eyes */}
        <circle cx="38" cy="54" r="5" fill="#312e81" />
        <circle cx="62" cy="54" r="5" fill="#312e81" />
        {/* Blush */}
        <circle cx="28" cy="62" r="4" fill="#fbcfe8" />
        <circle cx="72" cy="62" r="4" fill="#fbcfe8" />
        {/* Mouth */}
        <path d="M 42 63 Q 50 71 58 63" stroke="#312e81" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}

function getLoginErrorMessage(error: unknown) {
  if (error && typeof error === "object") {
    const message = "message" in error ? String(error.message ?? "") : "";
    const name = "name" in error ? String(error.name ?? "") : "";
    if (message) return message;
    if (name === "OperationError") {
      return "Your sign-in succeeded, but this device could not unlock your saved private chats. Try the password used when the chats were first protected, or use a device that remembers the key.";
    }
  }
  if (typeof error === "string" && error.trim()) return error;
  return "An unexpected error occurred";
}

function LoginPageContent() {
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get("redirectTo");
  const redirectTo = requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//")
    ? requestedRedirect
    : "/chat";
  const timedOut = searchParams.get("reason") === "timeout";
  const privateHistoryLogin = searchParams.get("reason") === "private-history";
  const verified = searchParams.get("verified") === "true";
  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  const linkGoogle = searchParams.get("linkGoogle") === "1";
  const linkError = searchParams.get("linkError") === "1";
  const methodConflict = searchParams.get("methodConflict") === "google";
  const googleSignIn = searchParams.get("google") === "1";

  const socialErrorMessage = isGoogleAccountConflict({ code: oauthError })
    ? googleAccountConflictMessage
    : linkError
    ? "Google sign-in could not be linked. Use the sign-in method that was used when this account was created."
    : oauthError
    ? oauthErrorDescription || "Google sign-in could not be completed. Please try again."
    : "";

  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberChatOnDevice, setRememberChatOnDevice] = useState(true);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const isSigningInRef = useRef(false);
  const hasStartedRedirectRef = useRef(false);

  const redirectAfterAuthentication = (destination: string) => {
    if (hasStartedRedirectRef.current) return;
    hasStartedRedirectRef.current = true;

    // Authentication happens through a fetch request, outside the Next router.
    // A document navigation guarantees that the newly-set session/onboarding
    // cookies reach the protected route instead of reusing stale router data.
    window.location.replace(destination);
  };

  // Redirect if already authenticated on mount
  useEffect(() => {
    let isCurrent = true;

    const checkSession = async () => {
      try {
        const { data } = await neon.auth.getSession();
        if (!data.session || !isCurrent || isSigningInRef.current) return;

        // Visiting the public sign-in page is an explicit request to sign in
        // again. Clear any previous session so Home → Sign in always presents
        // the credential form instead of auto-routing to onboarding/chat.
        // OAuth/linking callbacks must keep their session for the callback flow.
        const isAuthCallback = googleSignIn || linkGoogle || linkError || methodConflict;
        if (!isAuthCallback) {
          clearChatEncryptionKeys();
          await neon.auth.signOut();
          document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
          return;
        }

        setSuccessMsg("Already signed in! Redirecting...");
        if (document.cookie.split("; ").includes("jl_ob=1") && !googleSignIn && !linkError && !methodConflict) {
          redirectAfterAuthentication(redirectTo);
          return;
        }

        const { data: profile, error: profileError } = await neon.from("profiles")
          .select("role, onboarding_completed")
          .eq("id", data.session.user.id)
          .maybeSingle();
        if (!isCurrent) return;

        if (profileError) {
          console.error("Could not read the signed-in user's profile:", profileError);
          await neon.auth.signOut();
          setErrorMsg("Your sign-in succeeded, but your account data could not be loaded. Please try again.");
          return;
        }

        if (profile?.role === "admin" || profile?.role === "counselor") {
          document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
          clearChatEncryptionKeys();
          await neon.auth.signOut();
          setErrorMsg(`This is a ${profile.role} account. Please sign in through the ${profile.role} login page.`);
          return;
        }

        if (linkError || methodConflict) {
          await neon.auth.signOut();
          return;
        }

        if (profile?.onboarding_completed) {
          document.cookie = "jl_ob=1; path=/; max-age=31536000; SameSite=Lax";
          redirectAfterAuthentication(redirectTo);
          return;
        }

        redirectAfterAuthentication("/onboarding");
      } catch (sessionError) {
        if (!isCurrent) return;
        console.error("Could not complete the existing-session redirect:", sessionError);
        setErrorMsg("Your session is ready, but we could not open your account. Please try again.");
      }
    };
    void checkSession();

    return () => {
      isCurrent = false;
    };
  }, [redirectTo, googleSignIn, linkError, linkGoogle, methodConflict]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Email and password are required");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setErrorMsg("Please enter a valid email address (e.g. name@domain.com)");
      return;
    }
    setLoading(true);
    isSigningInRef.current = true;
    setErrorMsg("");
    setSuccessMsg("");
    let authenticatedBeforeFailure = false;

    try {
      const { data: signInData, error } = await neon.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg(error.message ?? "Unable to sign in. Check your email and password, or use Google if this account was created with Google.");
        return;
      }

      // Read onboarding status once here → write lightweight cookie →
      // middleware will use cookie only from now on (zero DB calls per request)
      const signedInSession = signInData.session;
      const userId = signedInSession?.user.id;
      if (!signedInSession || !userId) {
        throw new Error("Your account session could not be started. Please try again.");
      }
      authenticatedBeforeFailure = true;

      await syncPendingProfile(signedInSession.user);

      // The password sign-in response sets the Neon Auth cookie first. Read the
      // profile through the server-side session so the Data API receives the
      // cookie-backed JWT instead of racing the browser token cache.
      const profileResponse = await fetch("/api/account/profile", { cache: "no-store" });
      const profilePayload = await profileResponse.json().catch(() => ({}));
      if (!profileResponse.ok) {
        console.error("Could not read the signed-in user's profile:", { userId, profilePayload });
        throw new Error("Your login succeeded, but your profile could not be verified. Please try again.");
      }

      let profile = profilePayload.profile as { role?: string; onboarding_completed?: boolean } | null;
      if (!profile) {
        console.warn("No profile exists after sign-in; creating the new account's minimal profile.", { userId });
        const { error: profileCreateError } = await neon.from("profiles").upsert({
          id: userId,
          email: signedInSession.user.email,
          onboarding_completed: false,
        });
        if (profileCreateError) {
          console.error("Could not create the signed-in user's profile:", profileCreateError);
          throw new Error("Your login succeeded, but account setup could not be loaded. Please refresh and try again.");
        }
        profile = { role: "user", onboarding_completed: false };
      }

      if (profile.role === "admin" || profile.role === "counselor") {
        const roleLogin = profile.role === "admin" ? "/admin/login" : "/counselor/login";
        throw new Error(`This is a ${profile.role} account. Please sign in through the ${profile.role} login page: ${roleLogin}`);
      }

      if (profile.onboarding_completed) {
        document.cookie = "jl_ob=1; path=/; max-age=31536000; SameSite=Lax";
      } else {
        document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
      }
      if (profile.role !== "admin" && profile.role !== "counselor") {
        // This setting only controls whether this browser keeps a local key
        // for private history. It must never turn a valid account login into
        // a forced sign-out.
        try {
          await unlockChatForLogin(userId, password, rememberChatOnDevice);
        } catch (privateHistoryError) {
          console.warn("Account sign-in succeeded but private history could not be unlocked:", privateHistoryError);
          setErrorMsg("You are signed in, but your private chats and diary could not be unlocked on this device. Try the password used when they were first protected, or use a device that remembers them.");
          return;
        }
      }
      const destination = profile.onboarding_completed ? redirectTo : "/onboarding";

      setSuccessMsg("Signed in! Redirecting...");
      redirectAfterAuthentication(destination);
    } catch (err: unknown) {
      console.error("Login flow failed after authentication:", err);
      if (authenticatedBeforeFailure) {
        clearChatEncryptionKeys();
        try {
          await neon.auth.signOut();
        } catch (signOutError) {
          console.warn("Could not clear the partial login session:", signOutError);
        }
        document.cookie = "jl_ob=; path=/; max-age=0; SameSite=Lax";
      }
      setErrorMsg(getLoginErrorMessage(err));
    } finally {
      setLoading(false);
      isSigningInRef.current = false;
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const callbackURL = new URL("/login", window.location.origin);
      callbackURL.searchParams.set("redirectTo", redirectTo);
      callbackURL.searchParams.set("google", "1");
      const errorCallbackURL = new URL("/login", window.location.origin);
      errorCallbackURL.searchParams.set("redirectTo", redirectTo);
      errorCallbackURL.searchParams.set("methodConflict", "google");
      const { error } = await neon.auth.signInWithGoogle({
        callbackURL: callbackURL.toString(),
        newUserCallbackURL: new URL("/onboarding", window.location.origin).toString(),
        errorCallbackURL: errorCallbackURL.toString(),
      });
      if (error) {
        setErrorMsg(isGoogleAccountConflict(error)
          ? googleAccountConflictMessage
          : error.message ?? "Unable to continue with Google");
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to continue with Google");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#6366f1] to-[#4f46e5] overflow-hidden font-sans">
      {/* Background blobs for premium depth */}
      <div aria-hidden="true" className="absolute -top-24 -left-24 w-[600px] h-[600px] bg-blue-500 rounded-full blur-[120px] opacity-25 pointer-events-none z-0" />
      <div aria-hidden="true" className="absolute -bottom-24 -right-24 w-[500px] h-[500px] bg-purple-500 rounded-full blur-[120px] opacity-25 pointer-events-none z-0" />

      <div className="relative z-10 w-full max-w-[460px] min-h-screen flex flex-col justify-between py-12 px-6 animate-page-entrance">
        <header className="flex items-center justify-start w-full mb-12 min-h-[38px]">
          <Link href="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all text-sm font-bold cursor-pointer decoration-transparent">
            <ArrowLeft weight="bold" className="w-4 h-4" />
            <span>Back to Portal</span>
          </Link>
        </header>

        <div className="flex-1 flex flex-col justify-center w-full mb-8 animate-fade-slide-up">
          <div className="mb-8 flex items-center justify-center gap-2">
            <CompanionDoodle name="doodle-encouraging" size={58} className="-rotate-6" />
            <CuteRobotFace className="mx-1" />
            <CompanionDoodle name="doodle-listening" size={58} className="rotate-6" />
          </div>

          <div className="text-center text-xl font-bold text-white mb-8 leading-relaxed max-w-[360px] mx-auto">
            Welcome back! Enter your email and password to sign in.
          </div>

          {timedOut && !errorMsg && (
            <div className="w-full p-4 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-200 text-sm font-semibold max-w-full text-center mb-4">
              <p>Your session has expired. Please sign in again.</p>
              <Link href="/" className="mt-3 inline-flex rounded-lg bg-white/15 px-4 py-2 text-white underline-offset-2 hover:underline">Back to Home</Link>
            </div>
          )}
          {privateHistoryLogin && !errorMsg && (
            <div className="w-full p-4 rounded-2xl bg-white/10 border border-white/25 text-white/85 text-sm font-semibold max-w-full text-center mb-4">
              Please sign in here to open your private chats and diary.
            </div>
          )}
          {verified && !errorMsg && !successMsg && (
            <div className="w-full p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-sm font-semibold max-w-full text-center mb-4">
              Email verified successfully! Please sign in.
            </div>
          )}
          {(errorMsg || socialErrorMessage) && (
            <div className="w-full p-4 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-200 text-sm font-semibold max-w-full text-center mb-4">
              {errorMsg || socialErrorMessage}
            </div>
          )}
          {successMsg && (
            <div className="w-full p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-sm font-semibold max-w-full text-center mb-4">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="w-full" autoComplete="on">
            <div className="flex flex-col gap-2 mb-4">
              <label className="text-xs font-extrabold tracking-widest text-white/60 ml-2">EMAIL ADDRESS</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@email.com"
                required
                className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-left outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner"
                autoComplete="username"
              />
            </div>

            <div className="flex flex-col gap-2 mb-6 relative">
              <label className="text-xs font-extrabold tracking-widest text-white/60 ml-2">PASSWORD</label>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-left outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner pr-12"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-5 top-[62%] -translate-y-1/2 text-white/60 hover:text-white"
              >
                {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <div className="-mt-3 mb-4 flex justify-end px-2">
              <Link href={`/forgot-password?email=${encodeURIComponent(email)}${redirectTo !== "/chat" ? `&redirectTo=${encodeURIComponent(redirectTo)}` : ""}`} className="text-sm font-semibold text-white/80 underline decoration-white/35 underline-offset-4 transition hover:text-white hover:decoration-white">
                Forgot password?
              </Link>
            </div>

            <label className="mb-2 flex items-start gap-3 px-2 text-sm text-white/90">
              <input
                type="checkbox"
                checked={rememberChatOnDevice}
                onChange={(event) => setRememberChatOnDevice(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-white"
              />
              <span>Remember this device for private chats <span className="block text-xs text-white/65">Turn off on shared devices. This does not change your sign-in session.</span></span>
            </label>

            <button type="submit" disabled={loading} aria-busy={loading} className="flex w-full items-center justify-center gap-3 py-4 px-8 rounded-full bg-white text-indigo-600 font-extrabold text-base tracking-wider shadow-lg hover:-translate-y-0.5 hover:shadow-xl hover:bg-opacity-95 transition-all cursor-pointer mt-4 disabled:cursor-wait disabled:opacity-70">
              {loading ? <><CircleNotch size={21} weight="bold" className="animate-spin" /> SIGNING IN...</> : "SIGN IN SECURELY"}
            </button>

            <div className="my-5 flex items-center gap-3 text-xs font-bold tracking-widest text-white/50">
              <span className="h-px flex-1 bg-white/20" /> OR <span className="h-px flex-1 bg-white/20" />
            </div>
            <button type="button" onClick={handleGoogleLogin} disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-white/10 px-8 py-4 text-base font-extrabold tracking-wider text-white transition-all hover:bg-white/20 disabled:cursor-wait disabled:opacity-70">
              <GoogleLogo size={21} weight="bold" /> CONTINUE WITH GOOGLE
            </button>
          </form>
        </div>

        <div className="w-full text-center">
          <Link href="/register" className="bg-transparent border-none text-white/80 text-sm font-bold tracking-wider uppercase hover:text-white transition-all cursor-pointer py-2 decoration-transparent">
            Don&apos;t have an account? Sign up
          </Link>
          <p className="mt-5 text-sm text-white/70">
            Counselor? <Link href="/counselor/login" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">Open staff sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
