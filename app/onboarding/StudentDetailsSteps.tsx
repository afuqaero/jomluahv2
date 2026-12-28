"use client";

import { useState } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { Buddy } from "../components/Buddy";
import { ConsentBox, StudentDetailsFields } from "../components/StudentDetailsFields";
import { checkStudentDetails, emptyStudentDetails, type StudentDetails, type StudentDetailsErrors } from "../lib/studentDetails";

/** Two screens after the wellbeing questions: who the student is, then who to call. */
export function StudentDetailsSteps({ needsStudentId, saveStudentId, onDone, onSkip }: {
  needsStudentId: boolean;
  saveStudentId: (studentId: string) => Promise<string>;
  onDone: () => void;
  onSkip: () => void;
}) {
  const [part, setPart] = useState<"student" | "guardian">("student");
  const [details, setDetails] = useState<StudentDetails>(emptyStudentDetails);
  const [studentId, setStudentId] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<StudentDetailsErrors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const change = (key: keyof StudentDetails, next: string) => {
    setDetails((current) => ({ ...current, [key]: next }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setMessage("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage("");
    const checked = checkStudentDetails(details);
    if (part === "student") {
      const { full_name, phone, faculty } = checked.errors;
      setErrors({ full_name, phone, faculty });
      if (needsStudentId && !studentId.trim()) return setMessage("Enter your student ID.");
      if (!full_name && !phone && !faculty) { setPart("guardian"); window.scrollTo(0, 0); }
      return;
    }
    setErrors(checked.errors);
    if (Object.keys(checked.errors).length) return;
    if (!consent) return setMessage("Tick the box to share these details, or choose Not now.");
    setSaving(true);
    try {
      const idError = needsStudentId ? await saveStudentId(studentId.trim()) : "";
      if (idError) return setMessage(idError);
      const response = await fetch("/api/account/details", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...checked.values, consent }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setErrors(result.errors ?? {}); return setMessage(result.error || "Your details could not be saved. Please try again."); }
      onDone();
    } catch {
      setMessage("Your details could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const guardian = part === "guardian";
  return <form onSubmit={submit} noValidate key={part} className="flex w-full flex-1 flex-col">
    <div className="flex-1 text-center">
      <Buddy who={guardian ? "heart" : "studentCard"} say={guardian ? "I've got you!" : "Who are you?"} />
      <h2 className="mx-auto mb-2 max-w-[380px] text-2xl font-extrabold leading-snug text-[#1e1b4b] sm:text-3xl">{guardian ? "Who should we call if you need help?" : "Help your counsellor know you"}</h2>
      <p className="mx-auto mb-6 max-w-[360px] text-[15px] leading-6 text-[#5b6278]">{guardian ? "Choose someone you trust. We ask only for your safety." : "Only your assigned counsellor can see these. The AI never does."}</p>
      {message && <p role="alert" className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/12 p-4 text-sm font-semibold text-red-700">{message}</p>}
      <StudentDetailsFields part={part} value={details} errors={errors} onChange={change} />
      {!guardian && needsStudentId && <div className="mt-4 text-left"><label htmlFor="details-student-id" className="text-sm font-bold text-[#3c3489]">Student ID</label><input id="details-student-id" value={studentId} onChange={(event) => { setStudentId(event.target.value); setMessage(""); }} maxLength={64} placeholder="Your UTHM student ID" autoComplete="off" className="mt-1.5 w-full rounded-xl border border-[#e4e2fb] bg-white px-4 py-3 text-base text-[#1e1b4b] outline-none placeholder:text-[#777c96] focus:border-[#635bdf]" /></div>}
      {guardian && <div className="mt-5"><ConsentBox checked={consent} onChange={(next) => { setConsent(next); setMessage(""); }} /></div>}
    </div>
    <div className="mt-7">
      <button type="submit" disabled={saving} className="w-full cursor-pointer rounded-2xl bg-[#635bdf] px-8 py-4 text-base font-extrabold tracking-wider text-white shadow-lg shadow-[#635bdf]/25 transition-all hover:-translate-y-0.5 hover:bg-[#5148cf] active:scale-[0.99] disabled:cursor-wait disabled:opacity-70">{saving ? "SAVING..." : guardian ? "SAVE AND FINISH" : "CONTINUE"}</button>
      <div className="mt-3 flex items-center justify-center gap-2">
        {guardian && <button type="button" onClick={() => { setMessage(""); setPart("student"); }} className="inline-flex min-h-11 items-center gap-1.5 px-4 text-sm font-semibold text-[#6b7196] hover:text-[#3c3489]"><ArrowLeft size={15} weight="bold" />Back</button>}
        <button type="button" onClick={onSkip} className="min-h-11 px-4 text-sm font-semibold text-[#6b7196] hover:text-[#3c3489]">Not now</button>
      </div>
    </div>
  </form>;
}
