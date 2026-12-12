"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, CircleNotch, EnvelopeSimple } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { neon } from "../lib/neonClient";
import { CompanionDoodle } from "../components/CompanionDoodles";

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordContent />
    </Suspense>
  );
}

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const isCounsellor = searchParams.get("role") === "counselor";
  const backHref = isCounsellor ? "/counselor/login" : "/login";
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const redirectTo = new URL("/reset-password", window.location.origin);
      if (isCounsellor) redirectTo.searchParams.set("role", "counselor");
      const result = await neon.auth.requestPasswordReset({
        email: trimmedEmail,
        redirectTo: redirectTo.toString(),
      });
      if (result.error) throw new Error(result.error.message || "We could not send the reset email.");
      setSent(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not send the reset email. Please try again.");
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
          <Link href={backHref} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold transition hover:border-white/30 hover:bg-white/20">
            <ArrowLeft weight="bold" className="h-4 w-4" />
            <span>Back to sign in</span>
          </Link>
        </header>

        <section className="flex flex-1 flex-col justify-center pb-16">
          <div className="mb-8 flex items-center justify-center gap-3">
            <CompanionDoodle name="doodle-listening" size={58} className="-rotate-6" />
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-lg">
              <EnvelopeSimple size={42} weight="duotone" className="text-indigo-600" />
            </div>
            <CompanionDoodle name="doodle-encouraging" size={58} className="rotate-6" />
          </div>

          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-white/65">Account recovery</p>
            <h1 className="text-3xl font-extrabold tracking-tight">Forgot your password?</h1>
            <p className="mx-auto mt-3 max-w-[360px] text-base leading-7 text-white/75">
              Enter the email linked to your JomLuah account and we&apos;ll send you a secure reset link.
            </p>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl border border-red-300/30 bg-red-500/15 p-4 text-center text-sm font-semibold text-red-100">{error}</p>}
          {sent ? (
            <div role="status" className="rounded-2xl border border-emerald-300/30 bg-emerald-500/15 p-5 text-center text-sm leading-6 text-emerald-50">
              If an account exists for that email, we&apos;ve sent password reset instructions. Check your inbox and spam folder.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="w-full">
              <label htmlFor="reset-email" className="mb-2 ml-2 block text-xs font-extrabold tracking-widest text-white/60">EMAIL ADDRESS</label>
              <input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="yourname@email.com" autoComplete="email" required className="w-full rounded-full border border-white/20 bg-white/10 px-6 py-4 text-xl text-white outline-none transition placeholder:text-white/40 focus:border-white/45 focus:bg-white/15" />
              <button type="submit" disabled={loading} className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-white px-8 py-4 text-base font-extrabold tracking-wider text-indigo-600 shadow-lg transition hover:-translate-y-0.5 hover:bg-white/95 disabled:cursor-wait disabled:opacity-70">
                {loading ? <><CircleNotch size={21} weight="bold" className="animate-spin" /> SENDING...</> : "SEND RESET LINK"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm leading-6 text-white/70">
            If you joined with Google and never added a JomLuah password, continue with Google instead.
          </p>
        </section>
      </div>
    </main>
  );
}
