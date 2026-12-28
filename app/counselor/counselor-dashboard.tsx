"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { House, SignOut, UsersThree } from "@phosphor-icons/react";
import { alertSteps, isClosed } from "../lib/alertCases";
import { useStaffSession } from "../lib/useStaffSession";
import { useAlertCases } from "./counselor-alerts";
import { StudentList, type Student } from "./counselor-clients";
import { CounselorHome, latestMood, useStudentMoods } from "./counselor-home";
import { StudentProfile } from "./student-profile";

export default function CounselorDashboard({ name = "" }: { name?: string }) {
  const signOut = useStaffSession("counselor");
  const cases = useAlertCases();
  const moods = useStudentMoods();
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

  const go = (target: typeof view) => { setView(target); setOpenId(""); };
  const openStudent = (id: string) => { setView("students"); setOpenId(id); };
  // Students with an open alert come first, the newest alerts at the top.
  const rows = useMemo(() => {
    const active = cases.alerts.filter((alert) => !isClosed(alert.status));
    const place = (id: string) => { const at = active.findIndex((alert) => alert.student_id === id); return at < 0 ? active.length : at; };
    return students.map((student) => ({
      ...student,
      alert: alertSteps.find(([status]) => status === active.find((alert) => alert.student_id === student.student_id)?.status)?.[1] ?? "",
      mood: latestMood(moods.byStudent[student.student_id]),
    })).sort((a, b) => place(a.student_id) - place(b.student_id));
  }, [students, cases.alerts, moods.byStudent]);
  // On a wide screen the first student is open already. A phone shows the list first.
  const [firstId, setFirstId] = useState("");
  if (!firstId && rows.length && !cases.loading) setFirstId(rows[0].student_id);
  const chosen = rows.find((row) => row.student_id === openId);
  const student = chosen ?? rows.find((row) => row.student_id === firstId);

  return (
    <main className="min-h-screen bg-[#f7f6ff] font-sans text-[#1e1b4b]">
      <header className="sticky top-0 z-20 border-b border-[#e4e2fb] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-3 sm:px-8">
          <Link prefetch={false} href="/counselor" className="shrink-0 text-[22px] font-extrabold tracking-tight text-[#1e1b4b]">JomLuah<span className="text-[#635bdf]">!</span> <span className="ml-1 text-sm font-semibold tracking-normal text-[#5b6278]">Counsellor</span></Link>
          <nav aria-label="Counsellor pages" className="order-3 flex w-full gap-1 sm:order-none sm:w-auto">
            {([[House, "Overview", "dashboard"], [UsersThree, "Students", "students"]] as const).map(([Icon, label, target]) => (
              <button key={target} type="button" aria-pressed={target === view} onClick={() => go(target)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition sm:flex-none ${target === view ? "bg-[#f0efff] text-[#5148cf]" : "text-[#5b6278] hover:bg-[#f7f6ff]"}`}><Icon size={19} weight={target === view ? "fill" : "regular"} />{label}</button>
            ))}
          </nav>
          <button type="button" onClick={signOut} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#5b6278] transition hover:bg-[#f7f6ff] hover:text-[#3c3489]"><SignOut size={18} /> Sign out</button>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-8 sm:py-8">
        {view === "students" ? <div className="lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-8">
            <div className={`lg:sticky lg:top-24 lg:-ml-2 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:px-2 lg:pb-4 ${chosen ? "hidden lg:block" : ""}`}><StudentList students={rows} openId={student?.student_id ?? ""} onOpen={setOpenId} search={search} onSearch={setSearch} loading={loading} error={error} onRefresh={loadStudents} /></div>
            <div className={`min-w-0 ${chosen ? "" : "hidden lg:block"}`}>{student && <StudentProfile key={student.student_id} student={student} cases={cases} onBack={() => setOpenId("")} />}</div>
          </div>
          : <>
            {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
            <CounselorHome name={name} students={rows} loading={loading} cases={cases} moods={moods} onOpen={openStudent} onSeeAll={() => go("students")} />
          </>}
      </div>
    </main>
  );
}
