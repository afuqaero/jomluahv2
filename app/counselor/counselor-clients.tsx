"use client";

import { useState, type ReactNode } from "react";
import { Download, ArrowRight, RefreshCw, Search, ShieldCheck } from "lucide-react";

type Student = { student_id: string; full_name: string | null; student_number: string | null };
type Checkin = { checkin_date: string; period: "morning" | "evening"; mood_score: number; submitted_at: string };

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function CounselorClients({ students, selectedId, onSelect, search, onSearch, loading, error, onRefresh, from, to, onFrom, onTo, checkinCount, average, checkins, chart }: {
  students: Student[];
  selectedId: string;
  onSelect: (id: string) => void;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  error: string;
  onRefresh: () => Promise<void>;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  checkinCount: number;
  average: number | null;
  checkins: Checkin[];
  chart: ReactNode;
}) {
  const [reportMessage, setReportMessage] = useState("");
  const selected = students.find((student) => student.student_id === selectedId);
  const filtered = students.filter((student) => `${student.full_name ?? ""} ${student.student_number ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  function downloadReport() {
    if (!selected) return;
    const rows: (string | number)[][] = [
      ["JomLuah student mood analytics report"],
      ["Student", selected.full_name || "Name not set"],
      ["Student ID", selected.student_number || selected.student_id],
      ["Period", `${from} to ${to}`],
      ["Mood check-ins", checkinCount],
      ["Average mood", average === null ? "—" : `${average.toFixed(1)} / 5`],
      [],
      ["Date", "Period", "Mood score", "Submitted at"],
      ...checkins.map((checkin) => [checkin.checkin_date, checkin.period, checkin.mood_score, checkin.submitted_at]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `jomluah-mood-report-${selected.student_number || selected.student_id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setReportMessage("Mood analytics report downloaded.");
  }

  return <div>
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#5475d8]">Counsellor workspace</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Student analytics</h1><p className="mt-2 text-sm text-[#687898]">Review mood scores for a selected student. Private chats and journals are never shown.</p></div><button type="button" onClick={onRefresh} disabled={loading} className="flex min-h-10 items-center gap-2 rounded-lg border border-[#dfe8f7] bg-white px-4 text-sm text-[#506184] hover:bg-[#f5f8ff] disabled:opacity-50"><RefreshCw size={16} /> Refresh</button></div>
    <div className="mb-5 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#687898]">Students</p><p className="mt-2 text-3xl font-bold">{students.length}</p></div><div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#687898]">Mood check-ins</p><p className="mt-2 text-3xl font-bold">{checkinCount}</p></div><div className="rounded-2xl bg-white p-5"><p className="text-sm text-[#687898]">Average mood</p><p className="mt-2 text-3xl font-bold">{average === null ? "—" : `${average.toFixed(1)} / 5`}</p></div></div>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {reportMessage && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{reportMessage}</p>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,1fr)]"><section className="min-w-0 rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="student-directory-title"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="student-directory-title" className="text-xl font-extrabold">Student directory</h2><p className="mt-1 text-xs text-[#7887a4]">{filtered.length} shown</p></div><label className="flex min-h-10 items-center gap-2 rounded-lg border border-[#e4ebf7] px-3 text-[#6d7d9d]"><Search size={17} /><span className="sr-only">Search students</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search students" className="w-36 bg-transparent text-sm outline-none placeholder:text-[#8996ad]" /></label></div>
      {loading ? <p role="status" className="py-12 text-center text-sm text-[#687898]">Loading students…</p> : filtered.length === 0 ? <p className="py-12 text-center text-sm text-[#687898]">{students.length ? "No students match this search." : "No student accounts are available."}</p> : <div className="mt-5 divide-y divide-[#edf1f8]">{filtered.map((student) => <button key={student.student_id} type="button" onClick={() => onSelect(student.student_id)} className={`flex min-h-20 w-full items-center gap-3 rounded-lg px-2 text-left transition hover:bg-[#f8faff] ${selectedId === student.student_id ? "bg-[#f5f8ff]" : ""}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#e7efff] text-sm font-bold text-[#4264ab]">{(student.full_name || "Student").split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{student.full_name || "Name not set"}</strong><span className="block text-xs text-[#7887a4]">{student.student_number || student.student_id}</span></span><span className="hidden rounded-full bg-[#e7f8f3] px-2.5 py-1 text-xs font-medium text-[#18816f] sm:inline">Analytics available</span><ArrowRight size={16} className="shrink-0 text-[#7f90af]" /></button>)}</div>}</section>
      <section className="min-w-0 rounded-2xl bg-white p-5 sm:p-6" aria-labelledby="student-detail-title"><div className="flex items-start justify-between gap-3"><h2 id="student-detail-title" className="text-xl font-extrabold">Student overview</h2><button type="button" onClick={downloadReport} disabled={!selected} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#5b5cf0] px-3 text-xs font-semibold text-white hover:bg-[#4b4cdf] disabled:cursor-not-allowed disabled:opacity-50"><Download size={15} /> Download report</button></div>{!selected ? <p className="mt-6 text-sm text-[#687898]">Select a student to view their mood analytics.</p> : <><div className="mt-6 flex items-center gap-3 border-b border-[#edf1f8] pb-5"><span className="grid h-12 w-12 place-items-center rounded-full bg-[#e7efff] font-bold text-[#4264ab]">{(selected.full_name || "Student").split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><div><p className="font-bold">{selected.full_name || "Name not set"}</p><p className="text-xs text-[#7887a4]">{selected.student_number || selected.student_id}</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-[#f6f9ff] p-4"><p className="text-xs text-[#687898]">Mood check-ins</p><p className="mt-1 text-2xl font-bold">{checkinCount}</p></div><div className="rounded-xl bg-[#f6f9ff] p-4"><p className="text-xs text-[#687898]">Average mood</p><p className="mt-1 text-2xl font-bold">{average === null ? "—" : `${average.toFixed(1)} / 5`}</p></div></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-[#637292]">From<input type="date" value={from} max={to} onChange={(event) => onFrom(event.target.value)} className="mt-1 block min-h-10 w-full rounded-lg border border-[#e1e8f4] px-2 text-sm" /></label><label className="text-xs font-semibold text-[#637292]">To<input type="date" value={to} min={from} onChange={(event) => onTo(event.target.value)} className="mt-1 block min-h-10 w-full rounded-lg border border-[#e1e8f4] px-2 text-sm" /></label></div><div className="mt-5"><h3 className="mb-3 text-sm font-bold">Mood over time</h3>{chart}</div></>}<p className="mt-5 flex items-center gap-2 border-t border-[#edf1f8] pt-4 text-xs leading-5 text-[#7887a4]"><ShieldCheck size={16} className="shrink-0" /> Only numeric mood analytics are included in reports.</p></section></div>
  </div>;
}
