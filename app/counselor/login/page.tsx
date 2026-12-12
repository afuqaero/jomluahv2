"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { counselorButtonClass, CounselorAuthShell, counselorInputClass } from "../auth-shell";
import { staffLogin } from "../../lib/useStaffSession";

export default function CounselorLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("reason");
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", restore);
    const notice = window.setTimeout(() => {
      if (reason === "timeout") setError("Signed out after one minute of inactivity.");
      if (reason === "unconfirmed") setError("Unable to confirm sign-out. Close this browser before leaving the device.");
    }, 0);
    return () => {
      window.clearTimeout(notice);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      await staffLogin("counselor", email, password);
    } catch (cause) {
      setPassword("");
      setError(cause instanceof Error ? cause.message : "Sign-in failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <CounselorAuthShell
      title="Counselor sign in"
      description="Welcome back. Please sign in with your work email to continue to the counselor portal."
    >
      <form onSubmit={handleSubmit} className="space-y-5" aria-busy={loading}>
        {error && <p role="alert" className="rounded-xl border border-[#e5b9ae] bg-[#fff2ee] px-4 py-3 text-sm leading-6 text-[#813b30]">{error}</p>}
        <div>
          <label htmlFor="counselor-email" className="text-sm font-semibold text-[#151b3b]">Work email</label>
          <input id="counselor-email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className={counselorInputClass} placeholder="name@university.edu" />
        </div>
        <div>
          <label htmlFor="counselor-password" className="text-sm font-semibold text-[#151b3b]">Password</label>
          <input id="counselor-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className={counselorInputClass} placeholder="Enter your password" />
          <div className="mt-2 flex justify-end">
            <Link href={`/forgot-password?role=counselor&email=${encodeURIComponent(email)}`} className="text-sm font-semibold text-[#5146dc] underline decoration-[#c8c8f2] underline-offset-4 transition hover:text-[#3e35b8] hover:decoration-[#5146dc]">
              Forgot password?
            </Link>
          </div>
        </div>
        <button type="submit" disabled={loading} className={counselorButtonClass}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="my-7 flex items-center gap-4 text-sm text-[#68708b]">
        <span aria-hidden="true" className="h-px flex-1 bg-[#d8daed]" />
        <span>New to JomLuah?</span>
        <span aria-hidden="true" className="h-px flex-1 bg-[#d8daed]" />
      </div>
      <Link href="/counselor/register" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-[#6366F1] px-5 text-sm font-bold text-[#4F46E5] transition hover:bg-[#f5f5ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]">
        Register as a counselor
      </Link>
      <p className="mt-5 text-center text-xs leading-5 text-[#68708b]">You can view numeric mood analytics and generate reports for student accounts. Private chats and journals remain private.</p>
    </CounselorAuthShell>
  );
}
