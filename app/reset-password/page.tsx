"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, CheckCircle, CircleNotch, Eye, EyeSlash, LockKey } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { neon } from "../lib/neonClient";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const isCounsellor = searchParams.get("role") === "counselor";
  const loginHref = isCounsellor ? "/counselor/login" : "/login";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      setError("This reset link is missing or has expired. Request a new one to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await neon.auth.resetPassword({ newPassword: password, token });
      if (result.error) throw new Error(result.error.message || "We could not reset your password.");
      setComplete(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not reset your password. Please request a new link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-gradient-to-b from-[#6366f1] to-[#4f46e5] font-sans text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-[600px] w-[600px] rounded-full bg-blue-500 opacity-25 blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-24 h-[500px] w-[500px] rounded-full bg-purple-500 opacity-25 blur-[120px]" />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-6 py-12">
        <header>
          <Link href={loginHref} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold transition hover:border-white/30 hover:bg-white/20">
            <ArrowLeft weight="bold" className="h-4 w-4" />
            <span>Back to sign in</span>
          </Link>
        </header>

        <section className="flex flex-1 flex-col justify-center pb-16">
          <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-lg">
            {complete ? <CheckCircle size={46} weight="duotone" className="text-emerald-500" /> : <LockKey size={42} weight="duotone" className="text-indigo-600" />}
          </div>
          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-white/65">Account recovery</p>
            <h1 className="text-3xl font-extrabold tracking-tight">{complete ? "Password updated" : "Create a new password"}</h1>
            <p className="mx-auto mt-3 max-w-[360px] text-base leading-7 text-white/75">
              {complete ? "Your password has been changed. You can now sign in securely." : "Choose a new password with at least 8 characters."}
            </p>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl border border-red-300/30 bg-red-500/15 p-4 text-center text-sm font-semibold text-red-100">{error}</p>}
          {complete ? (
            <Link href={loginHref} className="flex w-full items-center justify-center rounded-full bg-white px-8 py-4 text-base font-extrabold tracking-wider text-indigo-600 shadow-lg transition hover:-translate-y-0.5 hover:bg-white/95">CONTINUE TO SIGN IN</Link>
          ) : (
            <form onSubmit={handleSubmit} className="w-full">
              <label htmlFor="new-password" className="mb-2 ml-2 block text-xs font-extrabold tracking-widest text-white/60">NEW PASSWORD</label>
              <div className="relative">
                <input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" required minLength={8} className="w-full rounded-full border border-white/20 bg-white/10 px-6 py-4 pr-14 text-xl text-white outline-none transition placeholder:text-white/40 focus:border-white/45 focus:bg-white/15" />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white">{showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}</button>
              </div>
              <label htmlFor="confirm-password" className="mb-2 mt-5 ml-2 block text-xs font-extrabold tracking-widest text-white/60">CONFIRM PASSWORD</label>
              <input id="confirm-password" type={showPassword ? "text" : "password"} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Repeat your new password" autoComplete="new-password" required minLength={8} className="w-full rounded-full border border-white/20 bg-white/10 px-6 py-4 text-xl text-white outline-none transition placeholder:text-white/40 focus:border-white/45 focus:bg-white/15" />
              <button type="submit" disabled={loading} className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-white px-8 py-4 text-base font-extrabold tracking-wider text-indigo-600 shadow-lg transition hover:-translate-y-0.5 hover:bg-white/95 disabled:cursor-wait disabled:opacity-70">
                {loading ? <><CircleNotch size={21} weight="bold" className="animate-spin" /> UPDATING...</> : "UPDATE PASSWORD"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
