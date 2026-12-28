"use client";

import { ArrowClockwise, CaretRight, MagnifyingGlass, Warning } from "@phosphor-icons/react";

export type Student = { student_id: string; full_name: string | null; student_number: string | null; faculty?: string | null };

export function initials(name: string) {
  const words = name.split(/\s+/).filter((word) => /^[\p{L}]/u.test(word) && !/^(bin|binti|a\/l|a\/p)$/i.test(word));
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join("") || "?";
}

export function StudentRows({ students, alertIds, onOpen }: { students: Student[]; alertIds: Set<string>; onOpen: (id: string) => void }) {
  return <ul className="divide-y divide-[#eeedf8]">{students.map((student) => <li key={student.student_id}><button type="button" onClick={() => onOpen(student.student_id)} className="flex min-h-[72px] w-full items-center gap-3.5 rounded-xl px-2 py-3 text-left transition hover:bg-[#f7f6ff]">
    <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#f0efff] text-sm font-extrabold text-[#5148cf]">{initials(student.full_name || "")}</span>
    <span className="min-w-0 flex-1"><strong className="block break-words text-[15px]">{student.full_name || "Name not set"}</strong><span className="mt-0.5 block text-[13px] text-[#5b6278]">{[student.student_number, student.faculty?.split(" - ")[0]].filter(Boolean).join(" · ") || "No student ID"}</span></span>
    {alertIds.has(student.student_id) && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[13px] font-bold text-rose-700"><Warning size={14} weight="fill" />Alert</span>}
    <CaretRight size={17} weight="bold" className="shrink-0 text-[#8a87b5]" />
  </button></li>)}</ul>;
}

export function CounselorClients({ students, alertIds, onOpen, search, onSearch, loading, error, onRefresh }: {
  students: Student[];
  alertIds: Set<string>;
  onOpen: (id: string) => void;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const wanted = search.trim().toLowerCase();
  const filtered = students.filter((student) => `${student.full_name ?? ""} ${student.student_number ?? ""} ${student.faculty ?? ""}`.toLowerCase().includes(wanted));

  return <div>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Your students</h1><p className="mt-2 text-sm text-[#5b6278]">Open a student to see their details, contact them and download a mood report.</p></div><button type="button" onClick={() => void onRefresh()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#e4e2fb] bg-white px-4 text-sm font-semibold text-[#3c3489] hover:border-[#635bdf] disabled:opacity-50"><ArrowClockwise size={17} /> Refresh</button></div>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <section className="rounded-2xl border border-[#e4e2fb] bg-white p-4 sm:p-6">
      <label className="flex min-h-12 items-center gap-2.5 rounded-xl border border-[#e4e2fb] px-4 text-[#5b6278] focus-within:border-[#635bdf]"><MagnifyingGlass size={18} /><span className="sr-only">Search students</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search by name, student ID or faculty" className="w-full min-w-0 bg-transparent text-base text-[#1e1b4b] outline-none placeholder:text-[#777c96] sm:text-sm" /></label>
      <div className="mt-3">{loading ? <p role="status" className="py-12 text-center text-sm text-[#5b6278]">Loading students…</p>
        : filtered.length === 0 ? <p className="py-12 text-center text-sm text-[#5b6278]">{students.length ? "No students match this search." : "No students are assigned to you yet. An administrator can assign them."}</p>
        : <StudentRows students={filtered} alertIds={alertIds} onOpen={onOpen} />}</div>
    </section>
  </div>;
}
