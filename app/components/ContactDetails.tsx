"use client";

import { useEffect, useState } from "react";
import { checkStudentDetails, emptyStudentDetails, type StudentDetails, type StudentDetailsErrors } from "../lib/studentDetails";
import { ConsentBox, StudentDetailsFields } from "./StudentDetailsFields";

/** Personalisation tab where a student sees, changes or removes what their counsellor can see. */
export function ContactDetails() {
  const [details, setDetails] = useState<StudentDetails>(emptyStudentDetails);
  const [errors, setErrors] = useState<StudentDetailsErrors>({});
  const [consent, setConsent] = useState(false);
  const [shared, setShared] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "saving" | "failed">("loading");
  const [removing, setRemoving] = useState(false);
  const [message, setMessage] = useState({ text: "", bad: false });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/account/details", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error();
      if (cancelled) return;
      if (result.details) { setDetails({ ...emptyStudentDetails, ...result.details }); setShared(true); setConsent(true); }
      setState("ready");
    }).catch(() => { if (!cancelled) setState("failed"); });
    return () => { cancelled = true; };
  }, []);

  const request = async (init: RequestInit, done: string) => {
    setState("saving");
    setMessage({ text: "", bad: false });
    try {
      const response = await fetch("/api/account/details", { headers: { "Content-Type": "application/json" }, ...init });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setErrors(result.errors ?? {}); setMessage({ text: result.error || "That did not work. Please try again.", bad: true }); return; }
      setShared(Boolean(result.details));
      setConsent(Boolean(result.details));
      setDetails(result.details ? { ...emptyStudentDetails, ...result.details } : emptyStudentDetails);
      setRemoving(false);
      setMessage({ text: done, bad: false });
    } catch {
      setMessage({ text: "That did not work. Check your connection and try again.", bad: true });
    } finally {
      setState("ready");
    }
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = checkStudentDetails(details);
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length) return;
    if (!consent) return setMessage({ text: "Tick the box to share these details with your counsellor.", bad: true });
    void request({ method: "PUT", body: JSON.stringify({ ...checked.values, consent }) }, "Saved. Your counsellor can see these details.");
  };
  const change = (key: keyof StudentDetails, next: string) => {
    setDetails((current) => ({ ...current, [key]: next }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setMessage({ text: "", bad: false });
  };

  if (state === "loading") return <p role="status" className="py-20 text-center text-sm text-[#6b6b78]">Loading contact details…</p>;
  if (state === "failed") return <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">Your contact details could not be loaded. Please try again later.</p>;
  return <form onSubmit={save} noValidate className="space-y-5" data-guide="contact-details">
    <div><h3 className="text-xl font-semibold tracking-tight text-[#202130]">Contact details</h3><p className="mt-1 text-sm leading-6 text-[#6b6b78]">Only your assigned counsellor can see these. The AI never reads them.</p></div>
    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2"><StudentDetailsFields part="student" value={details} errors={errors} onChange={change} idPrefix="contact" /><StudentDetailsFields part="guardian" value={details} errors={errors} onChange={change} idPrefix="contact" /></div>
    {!shared && <ConsentBox checked={consent} onChange={setConsent} />}
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={state === "saving"} className="min-h-11 rounded-xl bg-[#635bdf] px-5 text-sm font-semibold text-white hover:bg-[#524ac9] disabled:opacity-50">{state === "saving" ? "Saving…" : "Save contact details"}</button>
      {shared && (removing
        ? <><button type="button" disabled={state === "saving"} onClick={() => void request({ method: "DELETE" }, "Removed. Your counsellor can no longer see them.")} className="min-h-11 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700">Yes, remove them</button><button type="button" onClick={() => setRemoving(false)} className="min-h-11 px-3 text-sm font-semibold text-[#6b6b78]">Keep them</button></>
        : <button type="button" onClick={() => setRemoving(true)} className="min-h-11 px-3 text-sm font-semibold text-rose-700 hover:underline">Stop sharing and remove</button>)}
    </div>
    <p role="status" className={`text-sm ${message.bad ? "text-red-700" : "text-emerald-800"}`}>{message.text}</p>
  </form>;
}
