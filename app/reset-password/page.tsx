"use client";

import Link from "next/link";
import { Buddy } from "../components/Buddy";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, CircleNotch, Eye, EyeSlash } from "@phosphor-icons/react";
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
    <main className="relative min-h-screen w-full overflow-hidden bg-[#f7f6ff] font-sans text-[#1e1b4b]">
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-6 py-12">
        <header>
          <Link href={loginHref} className="inline-flex items-center gap-2 rounded-full border border-[#e4e2fb] bg-white px-4 py-2 text-sm font-bold text-[#3c3489] transition hover:border-[#635bdf]">
            <ArrowLeft weight="bold" className="h-4 w-4" />
            <span>Back to sign in</span>
          </Link>
        </header>

        <section className="flex flex-1 flex-col justify-center pb-16">
          <Buddy who={complete ? "checkLock" : "holdKey"} say={complete ? "All done!" : "New password!"} />
          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-[#6b7196]">Account recovery</p>
            <h1 className="text-3xl font-extrabold tracking-tight">{complete ? "Password updated" : "Create a new password"}</h1>
            <p className="mx-auto mt-3 max-w-[360px] text-base leading-7 text-[#6b7196]">
              {complete ? "Your password has been changed. You can now sign in securely." : "Choose a new password with at least 8 characters."}
            </p>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl border border-red-300/30 bg-red-500/10 p-4 text-center text-sm font-semibold text-red-700">{error}</p>}
          {complete ? (
            <Link href={loginHref} className="flex w-full items-center justify-center rounded-2xl bg-[#635bdf] px-8 py-4 text-base font-extrabold tracking-wider text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#5148cf]">CONTINUE TO SIGN IN</Link>
          ) : (
            <form onSubmit={handleSubmit} className="w-full">
              <label htmlFor="new-password" className="mb-2 ml-2 block text-xs font-extrabold tracking-widest text-[#6b7196]">NEW PASSWORD</label>
              <div className="relative">
                <input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" required minLength={8} className="w-full rounded-2xl border border-[#e4e2fb] bg-white px-6 py-4 pr-14 text-lg text-[#1e1b4b] outline-none transition placeholder:text-[#9a9fb8] focus:border-[#635bdf]" />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-5 top-1/2 -translate-y-1/2 text-[#6b7196] hover:text-[#3c3489]">{showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}</button>
              </div>
              <label htmlFor="confirm-password" className="mb-2 mt-5 ml-2 block text-xs font-extrabold tracking-widest text-[#6b7196]">CONFIRM PASSWORD</label>
              <input id="confirm-password" type={showPassword ? "text" : "password"} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Repeat your new password" autoComplete="new-password" required minLength={8} className="w-full rounded-2xl border border-[#e4e2fb] bg-white px-6 py-4 text-lg text-[#1e1b4b] outline-none transition placeholder:text-[#9a9fb8] focus:border-[#635bdf]" />
              <button type="submit" disabled={loading} className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#635bdf] px-8 py-4 text-base font-extrabold tracking-wider text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#5148cf] disabled:cursor-wait disabled:opacity-70">
                {loading ? <><CircleNotch size={21} weight="bold" className="animate-spin" /> UPDATING...</> : "UPDATE PASSWORD"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
