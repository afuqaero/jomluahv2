"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { CaretRight, Warning } from "@phosphor-icons/react";
import GuideStar from "../components/GuideStar";
import { alertSteps, isClosed, type AlertCase } from "../lib/alertCases";
import { dayNumber, dayStamp, moodLabel, moodLevels, summariseMoods, type MoodCheckin, type MoodSummary } from "../lib/moodSummary";
import type { AlertCases } from "./counselor-alerts";
import { initials, type Student } from "./counselor-clients";
import { CounselorTrends } from "./counselor-trends";
import { moodFaces } from "./mood-charts";

const SHOWN = 6;
const card = "min-w-0 rounded-2xl border border-[#e4e2fb] bg-white p-5 sm:p-6";
const directions = { higher: "Mood is going up", lower: "Mood is going down", steady: "Mood is about the same" } as const;
const greeting = (hour: number) => hour < 12 ? "Good morning" : hour < 19 ? "Good afternoon" : "Good evening";
const stepName = (alert: AlertCase) => alertSteps.find(([status]) => status === alert.status)?.[1] ?? "";
export const latestMood = (summary?: MoodSummary) => summary?.rows.length ? moodLabel(summary.rows[summary.rows.length - 1]) : null;

type Moods = { state: "loading" | "ready" | "failed"; byStudent: Record<string, MoodSummary> };

/** Each student's last 30 days, shared by the overview and the student list. */
export function useStudentMoods(): Moods {
  const [moods, setMoods] = useState<Moods>({ state: "loading", byStudent: {} });
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/counselor/moods?to=${dayStamp(new Date())}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error();
      const byStudent = Object.fromEntries(Object.entries(result.moods as Record<string, MoodCheckin[]>).map(([id, rows]) => [id, summariseMoods(rows, result.from, result.to)]));
      if (!cancelled) setMoods({ state: "ready", byStudent });
    }).catch(() => { if (!cancelled) setMoods({ state: "failed", byStudent: {} }); });
    return () => { cancelled = true; };
  }, []);
  return moods;
}

function Sparkline({ summary }: { summary: MoodSummary }) {
  const start = dayNumber(summary.days[0].day), span = Math.max(1, dayNumber(summary.days[summary.days.length - 1].day) - start);
  const points = summary.days.map((point) => `${((dayNumber(point.day) - start) / span) * 100} ${36 - ((point.average - 1.6) / 3.8) * 32}`);
  return <svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-3 h-10 w-full"><path d={`M${points.join("L")}`} fill="none" stroke="#635bdf" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>;
}

export function CounselorHome({ name, students, loading, cases, moods, onOpen, onSeeAll }: {
  name: string;
  students: Student[];
  loading: boolean;
  cases: AlertCases;
  moods: Moods;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
}) {
  const today = dayStamp(new Date());
  const active = useMemo(() => cases.alerts.filter((alert) => !isClosed(alert.status)), [cases.alerts]);
  const fresh = active.filter((alert) => alert.status === "open");
  const first = fresh[0];
  const latest = students.map((student) => latestMood(moods.byStudent[student.student_id]));
  const quiet = latest.filter((label) => !label).length;
  const alertFor = (id: string) => active.find((alert) => alert.student_id === id);

  // Nothing here may say "up to date" unless the alerts really were loaded.
  const line = cases.loading ? "Checking for safety alerts…"
    : cases.error ? "Safety alerts could not be loaded, so please check again before you rely on this page."
    : first ? `${fresh.length === 1 ? "1 new safety alert needs" : `${fresh.length} new safety alerts need`} you first. Start with ${first.student_name || "this student"}.`
    : active.length ? `No new safety alerts. ${active.length === 1 ? "1 alert is" : `${active.length} alerts are`} still being handled.`
    : "No safety alerts need action right now.";

  return <>
    <section className="flex flex-col overflow-hidden rounded-3xl bg-[#635bdf] text-white sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1 p-6 sm:p-9">
        <time dateTime={today} className="text-sm text-[#edebff]">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
        <h1 className="mt-1.5 break-words text-3xl font-extrabold leading-tight tracking-tight sm:text-[42px]">{greeting(new Date().getHours())}{name && `, ${name}`}</h1>
        <p role="status" className="mt-2.5 max-w-[46ch] text-[17px] leading-7 text-[#f3f1ff]">{line}</p>
        {first ? <button type="button" onClick={() => onOpen(first.student_id)} className="mt-5 min-h-12 rounded-xl bg-white px-5 text-sm font-bold text-[#5148cf] transition hover:bg-[#f0efff]">Open the alert</button>
          : cases.error && <button type="button" onClick={() => void cases.reload()} className="mt-5 min-h-12 rounded-xl bg-white px-5 text-sm font-bold text-[#5148cf] transition hover:bg-[#f0efff]">Check again</button>}
      </div>
      <div className="-mb-3 -mt-8 self-end pr-5 sm:mt-5 sm:pr-10 [&_.guide-star]:[--star:120px] sm:[&_.guide-star]:[--star:190px]"><GuideStar pose={fresh.length || cases.error ? "care" : "wave"} flip={false} lookAt={null} /></div>
    </section>

    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="safety-alerts-title" className={`min-w-0 rounded-2xl p-5 sm:p-6 ${active.length ? "bg-[#d61f4b] text-white" : "border border-[#e4e2fb] bg-white"}`}>
        <h2 id="safety-alerts-title" className="text-lg font-extrabold">Safety alerts</h2>
        <p className="mt-2 text-5xl font-extrabold leading-none tracking-tight">{cases.loading || cases.error ? "-" : active.length}</p>
        {active.length ? <ul className="mt-4 space-y-2">{active.map((alert) => <li key={alert.alert_id}><button type="button" onClick={() => onOpen(alert.student_id)} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-left text-sm text-[#1e1b4b] transition hover:bg-[#fff0f3]"><span className="min-w-0 flex-1"><strong className="block break-words">{alert.student_name || "Student"}</strong><span className="text-[13px] text-[#a30f35]">{stepName(alert)}</span></span><CaretRight size={16} weight="bold" className="shrink-0 text-[#a30f35]" /></button></li>)}</ul>
          : <p className="mt-3 text-sm leading-6 text-[#5b6278]">{cases.loading ? "Loading…" : cases.error || "No alerts need action right now. Closed alerts stay on the student's page."}</p>}
      </section>

      <section aria-labelledby="latest-mood-title" className={card}>
        <h2 id="latest-mood-title" className="text-lg font-extrabold">Latest mood</h2>
        {moods.state === "loading" || loading ? <p role="status" className="mt-3 text-sm text-[#5b6278]">Loading moods…</p>
          : moods.state === "failed" ? <p role="alert" className="mt-3 text-sm text-red-700">Moods could not be loaded. Please try again later.</p>
          : <><ul className="mt-4 space-y-3">{moodLevels.map((level) => { const count = latest.filter((label) => label === level.label).length; return <li key={level.label} className="flex items-center gap-3 text-sm"><Image src={moodFaces[level.label]} alt="" width={28} height={28} /><span className="w-12 shrink-0">{level.label}</span><span aria-hidden="true" className="h-3.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#f0efff]"><span className="block h-full rounded-full bg-[#635bdf]" style={{ width: `${students.length ? count / students.length * 100 : 0}%` }} /></span><strong className="w-5 text-right">{count}</strong></li>; })}</ul>
            <p className="mt-4 text-[13px] leading-5 text-[#5b6278]">Each student&apos;s last check-in, in the last 30 days.{quiet > 0 && ` ${quiet} ${quiet === 1 ? "student has" : "students have"} none.`}</p></>}
      </section>
    </div>

    <section aria-labelledby="your-students-title" className={`${card} mt-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="your-students-title" className="text-xl font-extrabold">Your students</h2>{students.length > 0 && <button type="button" onClick={onSeeAll} className="min-h-11 rounded-xl bg-[#f0efff] px-4 text-sm font-bold text-[#5148cf] hover:bg-[#e4e2fb]">{students.length > SHOWN ? `See all ${students.length} students` : "Open student list"}</button>}</div>
      {loading ? <p role="status" className="py-10 text-center text-sm text-[#5b6278]">Loading students…</p>
        : students.length === 0 ? <p className="py-8 text-sm text-[#5b6278]">No students are assigned to you yet. An administrator can assign them.</p>
        : <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{students.slice(0, SHOWN).map((student) => {
          const summary = moods.byStudent[student.student_id], label = latestMood(summary), alert = alertFor(student.student_id);
          return <li key={student.student_id} className="flex"><button type="button" onClick={() => onOpen(student.student_id)} className={`w-full min-w-0 rounded-2xl border-2 p-4 text-left transition ${alert ? "border-[#d61f4b]" : "border-[#e4e2fb] hover:border-[#aaa4ee]"}`}>
            <span className="flex items-center gap-3"><span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#e9e7ff] text-sm font-extrabold text-[#5148cf]">{initials(student.full_name || "")}</span><span className="min-w-0 flex-1"><strong className="block break-words text-[15px] leading-5">{student.full_name || "Name not set"}</strong>{alert ? <span className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-bold text-[#b3123b]"><Warning size={14} weight="fill" />Safety alert, {stepName(alert).toLowerCase()}</span> : <span className="mt-0.5 block text-[13px] text-[#5b6278]">{moods.state !== "ready" ? student.student_number || "" : summary?.direction ? directions[summary.direction] : label ? "Too few check-ins to compare" : "No check-ins in 30 days"}</span>}</span>{label && <Image src={moodFaces[label]} alt={`Latest mood: ${label}`} width={34} height={34} className="shrink-0" />}</span>
            {summary && summary.days.length > 1 && <Sparkline summary={summary} />}
          </button></li>;
        })}</ul>}
    </section>
    <div className="mt-4"><CounselorTrends /></div>
  </>;
}
