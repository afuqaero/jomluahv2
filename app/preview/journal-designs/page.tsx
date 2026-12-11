"use client";

import {
  ArrowLeft,
  CalendarBlank,
  ChatCircleDots,
  Check,
  DotsThree,
  Heart,
  LockKey,
  PencilSimple,
  Sparkle,
  Tag,
  Trash,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";

const entry = "harini sedih x2";
const tags = ["Excited", "Personal", "Evening check-in"];

function Meta({ light = false }: { light?: boolean }) {
  return <div className={`flex flex-wrap items-center gap-2 text-xs font-semibold ${light ? "text-violet-200" : "text-slate-400"}`}><CalendarBlank size={15} /> 6 November 2026 · 3:26 PM</div>;
}

function Actions({ light = false }: { light?: boolean }) {
  return <div className="flex items-center gap-2"><button aria-label="Delete entry" className={`grid h-10 w-10 place-items-center rounded-full border transition hover:scale-105 ${light ? "border-white/15 text-violet-100 hover:bg-white/10" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}><Trash size={18} /></button><button aria-label="Edit entry" className={`grid h-10 w-10 place-items-center rounded-full border transition hover:scale-105 ${light ? "border-white/15 text-violet-100 hover:bg-white/10" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}><PencilSimple size={18} /></button><button aria-label="Close entry" className={`grid h-10 w-10 place-items-center rounded-full border transition hover:scale-105 ${light ? "border-white/15 text-violet-100 hover:bg-white/10" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}><X size={20} /></button></div>;
}

function Tags({ light = false }: { light?: boolean }) {
  return <div className="flex flex-wrap gap-2">{tags.map((tag) => <span key={tag} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${light ? "bg-white/10 text-violet-100 ring-1 ring-white/15" : "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100"}`}><Tag size={13} />{tag}</span>)}</div>;
}

function CardShell({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <section className={`rounded-[28px] border bg-white p-6 shadow-[0_20px_60px_rgba(70,77,150,.08)] ${className}`}><div className="mb-5 flex items-center justify-between"><p className="text-[11px] font-bold uppercase tracking-[0.22em] text-indigo-500">{label}</p><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">View only</span></div>{children}</section>;
}

export default function JournalDesignPreview() {
  return <main className="min-h-screen bg-[#f4f6fb] px-5 py-8 text-slate-900 sm:px-10"><div className="mx-auto max-w-7xl"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-indigo-600"><ArrowLeft size={17} /> Back to portal</Link><div className="mb-10 max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.25em] text-indigo-500">Temporary design study</p><h1 className="mt-2 text-4xl font-black tracking-tight">Four richer viewing-entry concepts</h1><p className="mt-3 text-sm leading-6 text-slate-500">Each version includes the date, mood tags, entry text, edit/delete/close actions, and a Chat with AI handoff. The real journal source is untouched.</p></div>
    <div className="grid gap-6 xl:grid-cols-2">
      <CardShell label="01 · Editorial paper" className="border-indigo-100"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-slate-400">Feeling sad</p><h2 className="mt-1 text-3xl font-black tracking-tight text-slate-900">A quiet check-in</h2></div><Actions /></div><div className="mt-6 flex items-center gap-2"><Meta /></div><div className="mt-6 rounded-3xl bg-[#fffdf8] p-6 ring-1 ring-[#ece8dd]"><p className="font-[Bradley_Hand,Segoe_Print,cursive] text-4xl leading-[1.5] text-slate-800">{entry}</p><div className="mt-6 border-t border-dashed border-[#e6dfd2] pt-4"><Tags /></div></div><button className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-200"><ChatCircleDots size={19} /> Chat with AI about this entry</button></CardShell>
      <CardShell label="02 · Mood scrapbook" className="border-rose-100 bg-[#fff9fa]"><div className="flex items-start justify-between gap-4"><div><div className="mb-2 inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-500"><Heart size={14} weight="fill" /> Sad day</div><h2 className="text-3xl font-black tracking-tight text-slate-900">A page for today</h2></div><Actions /></div><div className="mt-5 rounded-3xl border border-rose-100 bg-white p-5"><Meta /><p className="mt-8 font-[Bradley_Hand,Segoe_Print,cursive] text-4xl leading-[1.5] text-slate-800">{entry}</p><div className="mt-8"><p className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-400">Feeling tags</p><Tags /></div></div><div className="mt-5 flex items-center justify-between gap-3"><span className="text-xs font-semibold text-rose-400">You can revisit this moment anytime.</span><button className="inline-flex items-center gap-2 rounded-2xl bg-rose-400 px-4 py-3 text-sm font-extrabold text-white"><ChatCircleDots size={18} /> Talk it through</button></div></CardShell>
      <CardShell label="03 · Timeline note" className="border-emerald-100 bg-[#f3fbf7]"><div className="flex items-center justify-between"><div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-600"><Sparkle size={24} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-600">Evening reflection</p><h2 className="mt-1 text-2xl font-black">Feeling sad</h2></div></div><Actions /></div><div className="mt-6 border-l-2 border-emerald-200 pl-5"><Meta /><p className="mt-7 rounded-2xl bg-white p-5 font-[Bradley_Hand,Segoe_Print,cursive] text-4xl leading-[1.5] text-slate-800 shadow-sm">{entry}</p><div className="mt-5"><Tags /></div></div><div className="mt-6 flex gap-3"><button className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-extrabold text-white"><ChatCircleDots size={18} /> Ask Companion</button><button className="grid w-12 place-items-center rounded-2xl border border-emerald-200 bg-white text-emerald-600"><DotsThree size={22} /></button></div></CardShell>
      <CardShell label="04 · Private vault" className="border-violet-200 bg-[#2d2853] text-white"><div className="flex items-start justify-between gap-4"><div><div className="mb-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-violet-200"><LockKey size={15} /> Private entry</div><h2 className="text-3xl font-black">A safe place to pause</h2></div><Actions light /></div><div className="mt-6 rounded-3xl border border-white/10 bg-white/10 p-5"><Meta light /><p className="mt-8 font-[Bradley_Hand,Segoe_Print,cursive] text-4xl leading-[1.5] text-white">{entry}</p><div className="mt-8"><Tags light /></div></div><div className="mt-5 flex items-center justify-between gap-3"><span className="text-xs text-violet-200">Only you can see this entry.</span><button className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-extrabold text-[#403b7a]"><ChatCircleDots size={18} /> Reflect with AI</button></div></CardShell>
    </div></div></main>;
}
