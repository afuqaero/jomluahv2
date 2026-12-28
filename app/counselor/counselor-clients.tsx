"use client";

import Image from "next/image";
import { ArrowClockwise, MagnifyingGlass } from "@phosphor-icons/react";
import { moodFaces } from "./mood-charts";

export type Student = { student_id: string; full_name: string | null; student_number: string | null; faculty?: string | null };

export function initials(name: string) {
  const words = name.split(/\s+/).filter((word) => /^[\p{L}]/u.test(word) && !/^(bin|binti|a\/l|a\/p)$/i.test(word));
  return words.slice(0, 2).map((word) => word[0].toUpperCase()).join("") || "?";
}

type Row = Student & { alert: string; mood: string | null };

/** The student list beside the open student, like an inbox. Alerts come first. */
export function StudentList({ students, openId, onOpen, search, onSearch, loading, error, onRefresh }: {
  students: Row[];
  openId: string;
  onOpen: (id: string) => void;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
}) {
  const wanted = search.trim().toLowerCase();
  const found = students.filter((student) => `${student.full_name ?? ""} ${student.student_number ?? ""} ${student.faculty ?? ""}`.toLowerCase().includes(wanted));
  const groups = [["Needs you now", found.filter((student) => student.alert)], ["Everyone else", found.filter((student) => !student.alert)]] as const;

  return <section aria-labelledby="student-list-title">
    <div className="flex items-center justify-between gap-3 pl-2"><h1 id="student-list-title" className="text-2xl font-extrabold tracking-tight">Students</h1><button type="button" onClick={() => void onRefresh()} disabled={loading} aria-label="Refresh students" className="grid h-11 w-11 place-items-center rounded-xl text-[#5b6278] hover:bg-[#ecebfb] disabled:opacity-50"><ArrowClockwise size={18} /></button></div>
    <label className="mt-2 flex min-h-12 items-center gap-2.5 rounded-xl border border-[#e4e2fb] bg-white px-3.5 text-[#5b6278] focus-within:border-[#635bdf]"><MagnifyingGlass size={18} className="shrink-0" /><span className="sr-only">Search students</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Name, student ID or faculty" className="w-full min-w-0 bg-transparent text-base text-[#1e1b4b] outline-none placeholder:text-[#777c96] sm:text-sm" /></label>
    {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {loading ? <p role="status" className="py-12 text-center text-sm text-[#5b6278]">Loading students…</p>
      : !found.length ? !error && <p className="px-2 py-10 text-sm text-[#5b6278]">{students.length ? "No students match this search." : "No students are assigned to you yet. An administrator can assign them."}</p>
      : groups.map(([title, rows]) => rows.length > 0 && <div key={title}><h2 className="px-2 pb-1.5 pt-4 text-sm font-bold text-[#5b6278]">{title}</h2><ul className="space-y-1">{rows.map((student) => {
        const open = student.student_id === openId;
        return <li key={student.student_id}><button type="button" aria-current={open ? "true" : undefined} onClick={() => onOpen(student.student_id)} className={`flex min-h-[68px] w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition ${open ? "lg:bg-white lg:shadow-[0_2px_10px_rgba(49,40,120,0.12)]" : "hover:bg-[#ecebfb]"}`}>
          <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-extrabold ${student.alert ? "bg-[#d61f4b] text-white" : "bg-[#e9e7ff] text-[#5148cf]"}`}>{initials(student.full_name || "")}</span>
          <span className="min-w-0 flex-1"><strong className="block break-words text-[15px] leading-5">{student.full_name || "Name not set"}</strong><span className={`mt-0.5 block text-[13px] ${student.alert ? "font-semibold text-[#b3123b]" : "text-[#5b6278]"}`}>{student.alert ? `Alert: ${student.alert.toLowerCase()}` : [student.student_number, student.faculty?.split(" - ")[0]].filter(Boolean).join(" · ") || "No student ID"}</span></span>
          {student.mood && <Image src={moodFaces[student.mood]} alt={`Latest mood: ${student.mood}`} width={30} height={30} className="shrink-0" />}
        </button></li>;
      })}</ul></div>)}
  </section>;
}
