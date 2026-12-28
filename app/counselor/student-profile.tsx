"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Copy, DownloadSimple, EnvelopeSimple, IdentificationCard, Phone, ShieldCheck, UsersThree } from "@phosphor-icons/react";
import { formatPhone } from "../lib/studentDetails";
import { dayNumber, dayStamp, directionText, longDate, moodLabel, summariseMoods, summarySentences, type MoodCheckin } from "../lib/moodSummary";
import { MoodLine, MoodShares } from "./mood-charts";
import { AlertCaseCard, type AlertCases } from "./counselor-alerts";
import { initials, type Student } from "./counselor-clients";
import { isClosed } from "../lib/alertCases";

type Details = {
  student_id: string;
  preferred_name: string | null;
  student_number: string | null;
  full_name: string | null;
  faculty: string | null;
  phone: string | null;
  email: string | null;
  age: number | null;
  gender: string | null;
  guardian_name: string | null;
  guardian_relationship: string | null;
  guardian_phone: string | null;
  shared_at: string | null;
};

const LONGEST_PERIOD = 91;
const daysAgo = (count: number) => { const now = new Date(); return dayStamp(new Date(now.getFullYear(), now.getMonth(), now.getDate() - count)); };
const card = "rounded-2xl border border-[#e4e2fb] bg-white p-5 sm:p-6";

function PhoneLine({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <p className="text-sm text-[#5b6278]">No number shared</p>;
  const shown = formatPhone(value);
  const copy = async () => {
    try { await navigator.clipboard.writeText(shown); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* The number stays on screen to copy by hand. */ }
  };
  return <div className="flex flex-wrap items-center gap-2">
    <a href={`tel:${value}`} aria-label={`Call ${label}, ${shown}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#635bdf] px-4 text-sm font-bold text-white transition hover:bg-[#5148cf]"><Phone size={17} weight="fill" />{shown}</a>
    <button type="button" onClick={() => void copy()} aria-label={`Copy ${label}'s number`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#e4e2fb] px-3 text-sm font-semibold text-[#3c3489] transition hover:border-[#635bdf]">{copied ? <Check size={16} weight="bold" /> : <Copy size={16} />}<span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
  </div>;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-[13px] text-[#5b6278]">{label}</dt><dd className="mt-0.5 break-words text-sm font-semibold text-[#1e1b4b]">{children}</dd></div>;
}

export function StudentProfile({ student, cases, onBack }: { student: Student; cases: AlertCases; onBack: () => void }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [detailsError, setDetailsError] = useState("");
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(daysAgo(0));
  const [loaded, setLoaded] = useState<{ key: string; rows: MoodCheckin[]; error: string }>({ key: "", rows: [], error: "" });
  const [includeContacts, setIncludeContacts] = useState(true);
  const [includeAlerts, setIncludeAlerts] = useState(true);
  const [report, setReport] = useState<{ state: "idle" | "busy" | "done" | "failed" }>({ state: "idle" });

  const id = student.student_id;
  const length = from && to ? dayNumber(to) - dayNumber(from) + 1 : 0;
  const rangeError = !from || !to ? "Choose both dates." : length < 1 ? "The first date must come before the last date." : length > LONGEST_PERIOD ? "Choose a period of 3 months or less." : "";
  const key = `${from}:${to}`;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/counselor/student?${new URLSearchParams({ studentId: id })}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!cancelled) setDetails(result.student ?? null);
    }).catch((cause) => { if (!cancelled) setDetailsError(cause instanceof Error && cause.message ? cause.message : "Student details could not be loaded."); });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (rangeError) return;
    let cancelled = false;
    fetch(`/api/counselor/checkins?${new URLSearchParams({ studentId: id, from, to })}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!cancelled) setLoaded({ key, rows: result.checkins ?? [], error: "" });
    }).catch((cause) => { if (!cancelled) setLoaded({ key, rows: [], error: cause instanceof Error && cause.message ? cause.message : "Mood check-ins could not be loaded." }); });
    return () => { cancelled = true; };
  }, [id, from, to, key, rangeError]);

  const ready = !rangeError && loaded.key === key && !loaded.error;
  const summary = useMemo(() => rangeError ? null : summariseMoods(loaded.key === key ? loaded.rows : [], from, to), [loaded, key, from, to, rangeError]);
  const name = details?.full_name || student.full_name || "Name not set";
  const shared = Boolean(details?.shared_at);
  const alerts = cases.alerts.filter((alert) => alert.student_id === id);
  // Alerts that were open at any time during the chosen period.
  const periodAlerts = alerts.filter((alert) => dayStamp(new Date(alert.first_occurred_at)) <= to && dayStamp(alert.closed_at ? new Date(alert.closed_at) : new Date()) >= from);
  const number = details?.student_number || student.student_number;

  async function downloadReport() {
    setReport({ state: "busy" });
    try {
      const { createMoodReportPdf } = await import("../lib/moodReportPdf");
      const blob = await createMoodReportPdf({
        student: {
          name, studentNumber: number, faculty: details?.faculty, age: details?.age, gender: details?.gender,
          phone: details?.phone, email: details?.email, guardianName: details?.guardian_name,
          guardianRelationship: details?.guardian_relationship, guardianPhone: details?.guardian_phone,
        },
        includeContacts: includeContacts && shared, from, to, checkins: loaded.rows, alerts: includeAlerts ? periodAlerts : [],
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `JomLuah mood report ${(number || name).replace(/[^a-zA-Z0-9 _-]/g, "")} ${from} to ${to}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setReport({ state: "done" });
    } catch (cause) {
      console.error("Could not create the mood report:", cause);
      setReport({ state: "failed" });
    }
  }

  return <div>
    <button type="button" onClick={onBack} className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[#3c3489] hover:bg-[#f0efff]"><ArrowLeft size={17} weight="bold" /> All students</button>

    <header className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-[#635bdf] p-5 text-white sm:p-7">
      <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white text-xl font-extrabold text-[#5148cf]">{initials(name)}</span>
      <div className="min-w-0 flex-1 basis-60">
        <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{name}</h1>
        <p className="mt-1 text-sm text-[#edebff]">{[number, details?.faculty].filter(Boolean).join(" · ") || "No student ID"}</p>
        {shared && details?.preferred_name && details.preferred_name !== name && <p className="mt-0.5 text-sm text-[#edebff]">Likes to be called {details.preferred_name}</p>}
      </div>
    </header>

    {alerts.length > 0 && <section aria-labelledby="student-alerts-title" className="mt-5"><h2 id="student-alerts-title" className="mb-3 text-xl font-extrabold">Safety alerts</h2><div className="space-y-3">{alerts.map((alert) => <AlertCaseCard key={alert.alert_id} alert={alert} update={cases.update} startOpen={!isClosed(alert.status) && alert.status !== "open"} />)}</div></section>}

    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-1">
        {!details && !detailsError && <p role="status" className={`${card} text-sm text-[#5b6278]`}>Loading student details…</p>}
        {detailsError && <p role="alert" className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">{detailsError}</p>}
        {details && !shared && <section className={card}><h2 className="text-lg font-extrabold">No contact details yet</h2><p className="mt-2 text-sm leading-6 text-[#5b6278]">This student has not shared a phone number or guardian. JomLuah asks when they next sign in, and they can add them under Personalisation, Contact details.</p></section>}
        {shared && details && <>
          <section className={card} aria-labelledby="contact-title">
            <h2 id="contact-title" className="flex items-center gap-2 text-lg font-extrabold"><IdentificationCard size={22} className="text-[#635bdf]" />Student</h2>
            <div className="mt-4"><PhoneLine label={name} value={details.phone} /></div>
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Fact label="Age">{details.age ?? "Not shared"}</Fact>
              <Fact label="Gender">{details.gender ?? "Not shared"}</Fact>
              <div className="col-span-2"><Fact label="Faculty">{details.faculty}</Fact></div>
              <div className="col-span-2"><Fact label="Email">{details.email ? <a href={`mailto:${details.email}`} className="inline-flex items-center gap-1.5 text-[#5148cf] underline decoration-[#b9b5ea] underline-offset-4"><EnvelopeSimple size={16} className="shrink-0" />{details.email}</a> : "Not shared"}</Fact></div>
            </dl>
          </section>
          <section className={card} aria-labelledby="guardian-title">
            <h2 id="guardian-title" className="flex items-center gap-2 text-lg font-extrabold"><UsersThree size={22} className="text-[#635bdf]" />Guardian</h2>
            <p className="mt-3 text-sm font-semibold">{details.guardian_name}</p>
            <p className="mb-4 text-[13px] text-[#5b6278]">{details.guardian_relationship}</p>
            <PhoneLine label={details.guardian_name || "guardian"} value={details.guardian_phone} />
            <p className="mt-4 text-[13px] leading-5 text-[#5b6278]">Speak to the student first where you can. Call the guardian when you are worried about their safety.</p>
          </section>
          <p className="flex items-start gap-2 px-1 text-[13px] leading-5 text-[#5b6278] md:col-span-2 xl:col-span-1"><ShieldCheck size={17} className="mt-0.5 shrink-0" />{details.shared_at && `Shared by the student on ${longDate(dayStamp(new Date(details.shared_at)))}. `}Only you can see this.</p>
        </>}
      </div>

      <section className={`${card} min-w-0`} aria-labelledby="mood-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="mood-title" className="text-xl font-extrabold">Mood report</h2>
          <div className="flex gap-1 rounded-xl bg-[#f7f6ff] p-1" role="group" aria-label="Report period">{([[7, "7 days"], [30, "30 days"], [90, "3 months"]] as const).map(([count, label]) => { const on = to === daysAgo(0) && from === daysAgo(count - 1); return <button key={count} type="button" aria-pressed={on} onClick={() => { setFrom(daysAgo(count - 1)); setTo(daysAgo(0)); }} className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition ${on ? "bg-white text-[#5148cf] shadow-sm" : "text-[#5b6278] hover:text-[#3c3489]"}`}>{label}</button>; })}</div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-sm">{([["From", from, setFrom], ["To", to, setTo]] as const).map(([label, value, change]) => <label key={label} className="text-[13px] font-semibold text-[#5b6278]">{label}<input type="date" value={value} max={daysAgo(0)} onChange={(event) => change(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-[#e4e2fb] bg-white px-3 text-sm text-[#1e1b4b] outline-none focus:border-[#635bdf]" /></label>)}</div>

        {rangeError ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{rangeError}</p>
          : loaded.key === key && loaded.error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{loaded.error}</p>
          : !ready || !summary ? <p role="status" className="py-16 text-center text-sm text-[#5b6278]">Loading check-ins…</p>
          : !summary.rows.length ? <p className="mt-5 rounded-xl bg-[#f7f6ff] p-5 text-sm text-[#5b6278]">No mood check-ins in this period. Try a longer one.</p>
          : <>
            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">{[["Check-ins", String(summary.rows.length)], ["Average mood", `${summary.average!.toFixed(1)} / 5`], ["Most common", summary.mostCommon!.label], ["Second half", summary.direction ? directionText[summary.direction] : "Too few to compare"]].map(([label, value]) => <div key={label}><dt className="text-[13px] text-[#5b6278]">{label}</dt><dd className={`mt-1 font-extrabold ${value.length > 12 ? "text-base" : "text-2xl"}`}>{value}</dd></div>)}</dl>
            <div className="mt-7"><MoodLine summary={summary} from={from} /></div>
            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              <div><h3 className="mb-4 text-base font-extrabold">How often each mood was picked</h3><MoodShares summary={summary} /></div>
              <div><h3 className="mb-3 text-base font-extrabold">In short</h3><ul className="space-y-2 text-sm leading-6 text-[#40435a]">{summarySentences(summary).map((sentence) => <li key={sentence}>{sentence}</li>)}</ul></div>
            </div>
            <details className="mt-7 rounded-xl border border-[#e4e2fb]"><summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-bold text-[#3c3489]">All check-ins</summary><div className="max-h-80 overflow-y-auto px-4 pb-3"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-white text-[13px] text-[#5b6278]"><tr><th scope="col" className="py-2 font-semibold">Date</th><th scope="col" className="py-2 font-semibold">Morning</th><th scope="col" className="py-2 font-semibold">Evening</th></tr></thead><tbody>{[...summary.days].reverse().map(({ day, entries }) => <tr key={day} className="border-t border-[#eeedf8]"><th scope="row" className="py-2 font-normal">{longDate(day)}</th>{(["morning", "evening"] as const).map((period) => { const entry = entries.find((row) => row.period === period); return <td key={period} className="py-2">{entry ? moodLabel(entry) : "-"}</td>; })}</tr>)}</tbody></table></div></details>
          </>}

        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[#eeedf8] pt-5">
          <button type="button" onClick={() => void downloadReport()} disabled={!ready || report.state === "busy" || (!details && !detailsError)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#635bdf] px-5 text-sm font-bold text-white transition hover:bg-[#5148cf] disabled:cursor-not-allowed disabled:opacity-50"><DownloadSimple size={19} weight="bold" />{report.state === "busy" ? "Making the PDF…" : "Download PDF report"}</button>
          {shared && <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[#40435a]"><input type="checkbox" checked={includeContacts} onChange={(event) => setIncludeContacts(event.target.checked)} className="h-5 w-5 accent-[#635bdf]" />Include phone, email and guardian</label>}
          {periodAlerts.length > 0 && <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[#40435a]"><input type="checkbox" checked={includeAlerts} onChange={(event) => setIncludeAlerts(event.target.checked)} className="h-5 w-5 accent-[#635bdf]" />Include safety alerts and notes</label>}
          <p role="status" className={`text-sm ${report.state === "failed" ? "text-red-700" : "text-emerald-800"}`}>{report.state === "done" ? "Report downloaded. Keep it somewhere private." : report.state === "failed" ? "The report could not be made. Please try again." : ""}</p>
        </div>
      </section>
    </div>
  </div>;
}
