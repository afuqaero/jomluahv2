"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeSlash, GoogleLogo } from "@phosphor-icons/react";
import { neon as neon, syncPendingProfile } from "../lib/neonClient";
import { unlockAndMigrateChat } from "../lib/chatEncryption";
import Image from "next/image";
import {
  googleAccountConflictMessage,
  isExistingAccountError,
  isGoogleAccountConflict,
} from "../lib/authMethodPolicy";

export default function RegisterPage() {
  const minimumPasswordLength = 8;
  const router = useRouter();

  // Navigation states: "welcome" | "onboarding" | "login"
  const [view, setView] = useState<"welcome" | "onboarding" | "login">("welcome");
  
  // Onboarding step: 1 | 2 | 3 | 4 | 5
  const [step, setStep] = useState<number>(1);

  // Form states
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberChatOnDevice, setRememberChatOnDevice] = useState(true);

  // Status states
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Determine active flow from URL params if present (e.g. /register?mode=login)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "login") {
        setView("login");
      }
    }
  }, []);

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1) {
      if (!fullName.trim()) {
        setErrorMsg("Please enter your name");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!studentId.trim()) {
        setErrorMsg("Please enter your Student ID");
        return;
      }
      setStep(3);
    } else if (step === 3) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email.trim() || !emailRegex.test(email)) {
        setErrorMsg("Please enter a valid email address (e.g. name@domain.com)");
        return;
      }
      setStep(4);
    } else if (step === 4) {
      if (!password || password.length < minimumPasswordLength) {
        setErrorMsg(`Password must be at least ${minimumPasswordLength} characters`);
        return;
      }
      setStep(5);
    }
  };

  const handleBack = () => {
    setErrorMsg("");
    if (step > 1) {
      setStep(step - 1);
    } else {
      setView("welcome");
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setErrorMsg("Please enter a valid email address (e.g. name@domain.com)");
      return;
    }
    if (!password || password.length < minimumPasswordLength) {
      setErrorMsg(`Password must be at least ${minimumPasswordLength} characters`);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const emailRedirectTo = typeof window !== "undefined"
        ? `${window.location.origin}/login?verified=true`
        : undefined;

      const { data, error } = await neon.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo,
          data: { full_name: fullName, student_id: studentId },
        },
      });
      if (error) {
        const message = error.message ?? "Unable to create account";
        if (isExistingAccountError(error)) {
          setSuccessMsg("An account already exists for this email. Redirecting you to sign in…");
          window.setTimeout(() => router.push(`/login?email=${encodeURIComponent(email.trim())}`), 900);
        } else {
          setErrorMsg(message);
        }
      } else {
        if (data?.user) {
          const { error: profileError } = await neon.from("profiles").upsert({
            id: data.user.id,
            email: data.user.email,
            full_name: fullName.trim(),
            student_id: studentId.trim(),
          });
          if (profileError) {
            localStorage.setItem(
              "jl_pending_profile",
              JSON.stringify({ email, full_name: fullName.trim(), student_id: studentId.trim() })
            );
          }
        }

        // Return to the normal sign-in screen after registration. Email
        // verification is not a prerequisite for this application's login.
        await neon.auth.signOut();
        setSuccessMsg("Account created successfully! Redirecting to sign in...");

        // Reset states so inputs are left empty and not autofilled or carried over
        setFullName("");
        setStudentId("");
        setEmail("");
        setPassword("");
        setConfirmPassword("");
        setStep(1);

        setTimeout(() => {
          router.push("/login");
        }, 1500);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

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
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const { data, error } = await neon.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg(error.message ?? "Unable to sign in");
      } else {
        if (data.session?.user) {
          await unlockAndMigrateChat(data.session.user.id, password, rememberChatOnDevice);
          await syncPendingProfile(data.session.user);
        }
        setSuccessMsg("Signed in! Redirecting...");
        setTimeout(() => router.push("/chat"), 1200);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const errorCallbackURL = new URL("/login", window.location.origin);
      errorCallbackURL.searchParams.set("redirectTo", "/chat");
      errorCallbackURL.searchParams.set("methodConflict", "google");
      const callbackURL = new URL("/login", window.location.origin);
      callbackURL.searchParams.set("redirectTo", "/chat");
      callbackURL.searchParams.set("google", "1");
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

  // Trigger handleNext or submit on Enter key inside inputs
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (step < 5) {
        handleNext();
      } else {
        handleRegisterSubmit(e);
      }
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#6366f1] to-[#4f46e5] overflow-hidden font-sans">
      {/* Background blobs for premium depth */}
      <div aria-hidden="true" className="absolute -top-24 -left-24 w-[600px] h-[600px] bg-blue-500 rounded-full blur-[120px] opacity-25 pointer-events-none z-0" />
      <div aria-hidden="true" className="absolute -bottom-24 -right-24 w-[500px] h-[500px] bg-purple-500 rounded-full blur-[120px] opacity-25 pointer-events-none z-0" />

      {/* Welcome View */}
      {view === "welcome" && (
        <div key="welcome" className="relative z-10 w-full max-w-[460px] min-h-screen flex flex-col justify-between py-12 px-6 animate-page-entrance">
          <header className="flex items-center justify-start w-full mb-12 min-h-[38px]">
            <Link href="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all text-sm font-bold cursor-pointer decoration-transparent">
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span>Back to Portal</span>
            </Link>
          </header>

          <div className="text-center flex-1 flex flex-col justify-center mb-8">
            <div className="relative w-28 h-28 rounded-full bg-white flex items-center justify-center shadow-lg mx-auto mb-8">
              <Image src="/assets/guide/star-wave.webp" alt="" width={90} height={96} className="h-24 w-auto object-contain" priority />
            </div>
            <h1 className="text-4xl sm:text-5xl font-black leading-tight tracking-tight text-white mb-5">Hi there,<br />I&apos;m Proxima!</h1>
            <p className="text-lg text-white/85 leading-relaxed max-w-[320px] mx-auto">Your AI companion throughout your journey</p>
          </div>

          <div className="flex flex-col gap-4 w-full mt-8">
            <button onClick={() => setView("onboarding")} className="w-full py-4 px-8 rounded-full bg-white text-indigo-600 font-extrabold text-base tracking-wider shadow-lg hover:-translate-y-0.5 hover:shadow-xl hover:bg-opacity-95 transition-all cursor-pointer">
              HI, PROXIMA!
            </button>
            <button type="button" onClick={handleGoogleLogin} disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-full border border-white/25 bg-white/10 px-8 py-4 text-base font-extrabold tracking-wider text-white transition-all hover:bg-white/20 disabled:cursor-wait disabled:opacity-70">
              <GoogleLogo size={21} weight="bold" /> SIGN UP WITH GOOGLE
            </button>
            <button onClick={() => setView("login")} className="bg-transparent border-none text-white/80 text-sm font-bold tracking-wider uppercase hover:text-white transition-all cursor-pointer py-2">
              I ALREADY HAVE AN ACCOUNT
            </button>
          </div>
        </div>
      )}

      {/* Onboarding / Conversational Steps View */}
      {view === "onboarding" && (
        <div key="onboarding" className="relative z-10 w-full max-w-[460px] min-h-screen flex flex-col justify-between py-12 px-6 animate-page-entrance">
          <header className="flex items-center justify-start w-full mb-12 min-h-[38px]">
            <button onClick={handleBack} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all text-sm font-bold cursor-pointer hover:scale-[1.02] active:scale-[0.98]">
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span>Back</span>
            </button>
          </header>

          <div key={step} className="text-center flex-1 flex flex-col justify-center mb-8 animate-slide-step">
            <div className="relative w-28 h-28 rounded-full bg-white flex items-center justify-center shadow-lg mx-auto mb-8 hover:scale-105 hover:-translate-y-1 active:scale-95 transition-all duration-300 cursor-pointer">
              <Image src="/assets/guide/star-cheer.webp" alt="" width={90} height={96} className="h-24 w-auto object-contain" priority />
            </div>
            
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug text-white mb-8 max-w-[380px] mx-auto text-center">
              {step === 1 && "So nice to meet you! What do your friends call you?"}
              {step === 2 && "Awesome! What is your UTHM Student ID?"}
              {step === 3 && "To secure your profile, what is your personal email?"}
              {step === 4 && "Finally, let's pick a strong password to protect your journal."}
              {step === 5 && "Just to be sure, let's re-type your password."}
            </h2>

            {errorMsg && (
              <div className="w-full p-4 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-200 text-sm font-semibold max-w-full text-center mb-4 animate-pop-in">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="w-full p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-sm font-semibold max-w-full text-center mb-4 animate-pop-in">
                {successMsg}
              </div>
            )}

            <div className="mt-4 mb-8 w-full">
              {step === 1 && (
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Your nickname..."
                  className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-center outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner hover:border-white/30"
                  autoFocus
                  autoComplete="off"
                />
              )}

              {step === 2 && (
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Your student ID..."
                  className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-center outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner hover:border-white/30"
                  autoFocus
                  autoComplete="off"
                />
              )}

              {step === 3 && (
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Your personal email..."
                  className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-center outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner hover:border-white/30"
                  autoFocus
                  autoComplete="off"
                />
              )}

              {step === 4 && (
                <div className="relative w-full">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Choose a password..."
                    minLength={minimumPasswordLength}
                    className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-center outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner pr-12 hover:border-white/30"
                    autoFocus
                    autoComplete="new-password"
                  />
                  <p className="mt-2 px-3 text-left text-xs font-medium text-white/65">
                    Use at least {minimumPasswordLength} characters.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              )}

              {step === 5 && (
                <div className="relative w-full">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Re-type password..."
                    className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-center outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner pr-12 hover:border-white/30"
                    autoFocus
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors"
                  >
                    {showConfirmPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="w-full">
            <div className="w-full mb-8">
              {step < 5 ? (
                <button onClick={handleNext} className="w-full py-4 px-8 rounded-full bg-white text-indigo-600 font-extrabold text-base tracking-wider shadow-lg hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99] hover:shadow-xl hover:bg-opacity-95 transition-all cursor-pointer">
                  CONTINUE
                </button>
              ) : (
                <button onClick={handleRegisterSubmit} disabled={loading} className="w-full py-4 px-8 rounded-full bg-white text-indigo-600 font-extrabold text-base tracking-wider shadow-lg hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99] hover:shadow-xl hover:bg-opacity-95 transition-all cursor-pointer">
                  {loading ? "CREATING..." : "START MY JOURNEY"}
                </button>
              )}
            </div>

            <div className="flex gap-2 justify-center mt-auto pt-4">
              {[1, 2, 3, 4, 5].map((s) => (
                <div
                  key={s}
                  className={`w-2 h-2 rounded-full transition-all duration-300 ${
                    s === step ? "bg-white scale-125" : s < step ? "bg-white/65" : "bg-white/25"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Login Prompt View */}
      {view === "login" && (
        <div key="login" className="relative z-10 w-full max-w-[460px] min-h-screen flex flex-col justify-between py-12 px-6 animate-page-entrance">
          <header className="flex items-center justify-start w-full mb-12 min-h-[38px]">
            <button onClick={() => setView("welcome")} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 hover:border-white/30 transition-all text-sm font-bold cursor-pointer">
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span>Back</span>
            </button>
          </header>

          <div className="flex-1 flex flex-col justify-center w-full mb-8">
            <div className="relative w-28 h-28 rounded-full bg-white flex items-center justify-center shadow-lg mx-auto mb-8">
              <Image src="/assets/guide/star-heart.webp" alt="" width={90} height={96} className="h-24 w-auto object-contain" priority />
            </div>
            
            <div className="text-center text-xl font-bold text-white mb-8 leading-relaxed max-w-[360px] mx-auto">
              Welcome back! Enter your email and password to sign in.
            </div>

            {errorMsg && (
              <div className="w-full p-4 rounded-2xl bg-red-500/12 border border-red-500/30 text-red-200 text-sm font-semibold max-w-full text-center mb-4">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="w-full p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-sm font-semibold max-w-full text-center mb-4">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="w-full" autoComplete="off">
              <div className="flex flex-col gap-2 mb-4">
                <label className="text-xs font-extrabold tracking-widest text-white/60 ml-2">EMAIL ADDRESS</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@email.com"
                  required
                  className="w-full bg-white/10 border border-white/20 py-4 px-6 rounded-full text-xl text-white font-sans text-left outline-none focus:border-white/45 focus:bg-white/15 transition-all placeholder-white/40 shadow-inner"
                  autoComplete="off"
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
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-5 top-[62%] -translate-y-1/2 text-white/60 hover:text-white"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <label className="mb-2 flex items-start gap-3 px-2 text-sm text-white/90">
                <input
                  type="checkbox"
                  checked={rememberChatOnDevice}
                  onChange={(event) => setRememberChatOnDevice(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-white"
                />
                <span>Remember this device for private chats <span className="block text-xs text-white/65">Turn off on shared devices.</span></span>
              </label>

              <button type="submit" disabled={loading} className="w-full py-4 px-8 rounded-full bg-white text-indigo-600 font-extrabold text-base tracking-wider shadow-lg hover:-translate-y-0.5 hover:shadow-xl hover:bg-opacity-95 transition-all cursor-pointer mt-4">
                {loading ? "SIGNING IN..." : "SIGN IN SECURELY"}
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
            <button onClick={() => { setView("onboarding"); setStep(1); }} className="bg-transparent border-none text-white/80 text-sm font-bold tracking-wider uppercase hover:text-white transition-all cursor-pointer py-2">
              Don&apos;t have an account? Sign up
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
