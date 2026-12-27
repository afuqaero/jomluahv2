"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, CircleNotch } from "@phosphor-icons/react";
import { useSearchParams } from "next/navigation";
import { neon } from "../lib/neonClient";
import { Buddy } from "../components/Buddy";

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
    <main className="relative min-h-screen w-full overflow-hidden bg-[#f7f6ff] font-sans text-[#1e1b4b]">
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-6 py-12">
        <header>
          <Link href={backHref} className="inline-flex items-center gap-2 rounded-full border border-[#e4e2fb] bg-white px-4 py-2 text-sm font-bold text-[#3c3489] transition hover:border-[#635bdf]">
            <ArrowLeft weight="bold" className="h-4 w-4" />
            <span>Back to sign in</span>
          </Link>
        </header>

        <section className="flex flex-1 flex-col justify-center pb-16">
          <Buddy who="sendMail" say="I'll help!" />

          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-[#6b7196]">Account recovery</p>
            <h1 className="text-3xl font-extrabold tracking-tight">Forgot your password?</h1>
            <p className="mx-auto mt-3 max-w-[360px] text-base leading-7 text-[#6b7196]">
              Enter the email linked to your JomLuah account and we&apos;ll send you a secure reset link.
            </p>
          </div>

          {error && <p role="alert" className="mb-4 rounded-2xl border border-red-300/30 bg-red-500/10 p-4 text-center text-sm font-semibold text-red-700">{error}</p>}
          {sent ? (
            <div role="status" className="rounded-2xl border border-emerald-300/30 bg-emerald-500/15 p-5 text-center text-sm leading-6 text-emerald-800">
              If an account exists for that email, we&apos;ve sent password reset instructions. Check your inbox and spam folder.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="w-full">
              <label htmlFor="reset-email" className="mb-2 ml-2 block text-xs font-extrabold tracking-widest text-[#6b7196]">EMAIL ADDRESS</label>
              <input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="yourname@email.com" autoComplete="email" required className="w-full rounded-2xl border border-[#e4e2fb] bg-white px-6 py-4 text-lg text-[#1e1b4b] outline-none transition placeholder:text-[#9a9fb8] focus:border-[#635bdf]" />
              <button type="submit" disabled={loading} className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-[#635bdf] px-8 py-4 text-base font-extrabold tracking-wider text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#5148cf] disabled:cursor-wait disabled:opacity-70">
                {loading ? <><CircleNotch size={21} weight="bold" className="animate-spin" /> SENDING...</> : "SEND RESET LINK"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm leading-6 text-[#6b7196]">
            If you joined with Google and never added a JomLuah password, continue with Google instead.
          </p>
        </section>
      </div>
    </main>
  );
}
