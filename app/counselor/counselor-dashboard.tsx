"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BellRinging, CalendarCheck, House, SignOut, UsersThree } from "@phosphor-icons/react";
import { isClosed } from "../lib/alertCases";
import { dayStamp } from "../lib/moodSummary";
import { useStaffSession } from "../lib/useStaffSession";
import { CounselorAlerts, useAlertCases } from "./counselor-alerts";
import { CounselorClients, StudentRows, type Student } from "./counselor-clients";
import { CounselorTrends } from "./counselor-trends";
import { StudentProfile } from "./student-profile";

const SHOWN_ON_DASHBOARD = 5;

export default function CounselorPage() {
  const signOut = useStaffSession("counselor");
  const cases = useAlertCases();
  const [students, setStudents] = useState<Student[]>([]);
  const [view, setView] = useState<"dashboard" | "students">("dashboard");
  const [openId, setOpenId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/counselor", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Counsellor access could not be verified.");
      setStudents((result.students ?? []) as Student[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Students could not be loaded.");
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadStudents); }, [loadStudents]);
  useEffect(() => { window.scrollTo(0, 0); }, [view, openId]);

  const active = cases.alerts.filter((alert) => !isClosed(alert.status));
  const alertIds = useMemo(() => new Set(cases.alerts.filter((alert) => !isClosed(alert.status)).map((alert) => alert.student_id)), [cases.alerts]);
  const today = dayStamp(new Date());
  const due = active.filter((alert) => alert.follow_up_on && alert.follow_up_on <= today).length;
  const student = students.find((row) => row.student_id === openId);
  const openStudent = (id: string) => { setView("students"); setOpenId(id); };
  const go = (target: typeof view) => { setView(target); setOpenId(""); };
  // Students with an open alert come first.
  const ordered = [...students].sort((a, b) => Number(alertIds.has(b.student_id)) - Number(alertIds.has(a.student_id)));

  return (
    <main className="min-h-screen bg-[#f7f6ff] font-sans text-[#1e1b4b]">
      <header className="sticky top-0 z-20 border-b border-[#e4e2fb] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-8">
          <Link prefetch={false} href="/counselor" className="shrink-0 text-[22px] font-extrabold tracking-tight text-[#1e1b4b]">JomLuah<span className="text-[#635bdf]">!</span> <span className="ml-1 text-sm font-semibold tracking-normal text-[#5b6278]">Counsellor</span></Link>
          <nav aria-label="Counsellor pages" className="order-3 flex w-full gap-1 sm:order-none sm:w-auto">
            {([[House, "Dashboard", "dashboard"], [UsersThree, "Students", "students"]] as const).map(([Icon, label, target]) => (
              <button key={target} type="button" aria-pressed={target === view} onClick={() => go(target)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition sm:flex-none ${target === view ? "bg-[#f0efff] text-[#5148cf]" : "text-[#5b6278] hover:bg-[#f7f6ff]"}`}><Icon size={19} weight={target === view ? "fill" : "regular"} />{label}</button>
            ))}
          </nav>
          <button type="button" onClick={signOut} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#5b6278] transition hover:bg-[#f7f6ff] hover:text-[#3c3489]"><SignOut size={18} /> Sign out</button>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8">
        {student && view === "students" ? <StudentProfile key={student.student_id} student={student} cases={cases} onBack={() => setOpenId("")} />
          : view === "students" ? <CounselorClients students={ordered} alertIds={alertIds} onOpen={setOpenId} search={search} onSearch={setSearch} loading={loading} error={error} onRefresh={loadStudents} />
          : <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
              <div><h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Dashboard</h1><time dateTime={today} className="mt-1.5 block text-sm text-[#5b6278]">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time></div>
              <dl className="flex flex-wrap gap-x-8 gap-y-3">{([[UsersThree, "Students", loading ? "-" : students.length, false], [BellRinging, "Open alerts", cases.loading ? "-" : active.length, active.length > 0], [CalendarCheck, "Follow-ups due", cases.loading ? "-" : due, due > 0]] as const).map(([Icon, label, value, urgent]) => <div key={label} className="flex items-center gap-3"><span aria-hidden="true" className={`grid h-11 w-11 place-items-center rounded-xl ${urgent ? "bg-rose-600 text-white" : "bg-[#e9e7ff] text-[#5148cf]"}`}><Icon size={22} weight="fill" /></span><div className="flex flex-col-reverse"><dt className="text-[13px] text-[#5b6278]">{label}</dt><dd className="text-2xl font-extrabold leading-tight">{value}</dd></div></div>)}</dl>
            </div>
            {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
            <CounselorAlerts cases={cases} onOpenStudent={openStudent} />
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
              <section className="rounded-2xl border border-[#e4e2fb] bg-white p-4 sm:p-6" aria-labelledby="your-students-title"><h2 id="your-students-title" className="px-2 text-xl font-extrabold">Your students</h2>
                {loading ? <p role="status" className="py-10 text-center text-sm text-[#5b6278]">Loading students…</p>
                  : students.length ? <div className="mt-2"><StudentRows students={ordered.slice(0, SHOWN_ON_DASHBOARD)} alertIds={alertIds} onOpen={openStudent} />{students.length > SHOWN_ON_DASHBOARD && <button type="button" onClick={() => go("students")} className="mt-2 min-h-11 w-full rounded-xl bg-[#f0efff] text-sm font-bold text-[#5148cf] hover:bg-[#e4e2fb]">See all {students.length} students</button>}</div>
                  : !error && <p className="px-2 py-8 text-sm text-[#5b6278]">No students are assigned to you yet. An administrator can assign them.</p>}
              </section>
              <CounselorTrends />
            </div>
          </>}
      </div>
    </main>
  );
}
