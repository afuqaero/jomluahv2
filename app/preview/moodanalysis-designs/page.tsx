"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  ChartLineUp,
  Check,
  Clock,
  Fire,
  Leaf,
  Notebook,
  Sparkle,
  TrendUp,
} from "@phosphor-icons/react";
import AppSidebar, { BackgroundDecor, MobileBottomNav } from "../../components/AppSidebar";
import { useAppTheme } from "../../components/useAppTheme";

type DesignKey = "paper" | "weather" | "rhythm" | "editorial";

const designs: Array<{ key: DesignKey; number: string; title: string; description: string }> = [
  { key: "paper", number: "01", title: "Quiet paper", description: "A journal-first overview that feels like opening a calm notebook." },
  { key: "weather", number: "02", title: "Mood weather", description: "A more visual read of the week, with one clear emotional headline." },
  { key: "rhythm", number: "03", title: "Your rhythm", description: "A structured calendar view for streaks, habits, and gentle consistency." },
  { key: "editorial", number: "04", title: "Reflection report", description: "An editorial monthly summary with space for patterns and meaning." },
];

const days = [
  { day: "Mon", date: "07", mood: "Good", color: "bg-[#9ac7a0]", height: "h-20" },
  { day: "Tue", date: "08", mood: "Okay", color: "bg-[#b8c7d8]", height: "h-12" },
  { day: "Wed", date: "09", mood: "Happy", color: "bg-[#e8bd69]", height: "h-28" },
  { day: "Thu", date: "10", mood: "Good", color: "bg-[#9ac7a0]", height: "h-24" },
  { day: "Fri", date: "11", mood: "Good", color: "bg-[#9ac7a0]", height: "h-24" },
  { day: "Sat", date: "12", mood: "Okay", color: "bg-[#b8c7d8]", height: "h-14" },
  { day: "Sun", date: "13", mood: "Happy", color: "bg-[#e8bd69]", height: "h-28" },
];

function PreviewShell({ children, tone = "light" }: { children: React.ReactNode; tone?: "light" | "ink" }) {
  return <div className={`min-h-[760px] overflow-hidden rounded-[28px] border shadow-[0_24px_80px_rgba(37,33,51,0.12)] ${tone === "ink" ? "border-[#303038] bg-[#17171b] text-[#f5f1e8]" : "border-[#e8e5df] bg-[#fbfaf7] text-[#27252a]"}`}>{children}</div>;
}

function PaperDesign() {
  return <PreviewShell>
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#89839a]">Thursday, 10 December</p><h2 className="mt-3 text-4xl font-medium tracking-[-0.05em] sm:text-6xl">How you&apos;ve been <em className="font-serif text-[#6366f1]">feeling.</em></h2><p className="mt-4 max-w-xl text-sm leading-6 text-[#77737d]">A gentle snapshot of your recent journal moments. Notice what is here without turning it into a score.</p></div>
        <button className="flex items-center gap-2 rounded-full bg-[#27252a] px-4 py-2.5 text-xs font-semibold text-white">Write today <ArrowRight size={14} /></button>
      </div>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-[22px] border border-[#e9e5dc] bg-white p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-[#8b8790]">Your week</p><h3 className="mt-1 text-xl font-semibold">Mostly steady, with room to breathe</h3></div><span className="rounded-full bg-[#edf6ee] px-3 py-1 text-xs font-semibold text-[#47734e]">Good overall</span></div><div className="mt-10 flex h-44 items-end justify-between gap-3 border-b border-[#efede8] pb-3">{days.map((day) => <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><div className={`w-full max-w-8 rounded-t-full ${day.color} ${day.height}`} /><span className="text-[10px] text-[#97939a]">{day.day}</span></div>)}</div><div className="mt-4 flex items-center gap-4 text-[11px] text-[#99959a]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#e8bd69]" /> Lighter</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#9ac7a0]" /> Steady</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#b8c7d8]" /> Quieter</span></div></div>
        <div className="rounded-[22px] bg-[#27252a] p-6 text-white sm:p-7"><Leaf size={22} className="text-[#e8bd69]" /><p className="mt-12 text-xs font-semibold uppercase tracking-[0.16em] text-white/45">A small reflection</p><p className="mt-3 text-2xl leading-tight tracking-[-0.04em]">You kept showing up, even on the quieter days.</p><p className="mt-5 text-xs leading-5 text-white/55">5 journalled days this week · 2 minutes is enough to begin</p><button className="mt-8 flex items-center gap-2 text-xs font-semibold text-[#e8bd69]">Open your journal <ArrowRight size={14} /></button></div>
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-3"><div className="rounded-[18px] border border-[#e9e5dc] bg-white p-5"><p className="text-xs text-[#928e95]">Journalled days</p><p className="mt-3 text-3xl font-semibold">18</p><p className="mt-1 text-xs text-[#928e95]">this year</p></div><div className="rounded-[18px] border border-[#e9e5dc] bg-white p-5"><p className="text-xs text-[#928e95]">Longest streak</p><p className="mt-3 text-3xl font-semibold">7 days</p><p className="mt-1 text-xs text-[#928e95]">your best rhythm</p></div><div className="rounded-[18px] border border-[#e9e5dc] bg-white p-5"><p className="text-xs text-[#928e95]">Words written</p><p className="mt-3 text-3xl font-semibold">12.4k</p><p className="mt-1 text-xs text-[#928e95]">across your entries</p></div></section>
    </main>
  </PreviewShell>;
}

function WeatherDesign() {
  return <PreviewShell>
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-12"><div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center"><div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#8b8790]"><span className="h-2 w-2 rounded-full bg-[#e8bd69]" /> Your emotional weather</p><h2 className="mt-5 text-5xl font-semibold tracking-[-0.07em] sm:text-7xl">Clearer than<br /><span className="text-[#6366f1]">last week.</span></h2><p className="mt-6 max-w-md text-sm leading-7 text-[#77737d]">Your entries feel more grounded this week. You mentioned rest, a difficult conversation, and one small win.</p><div className="mt-8 flex items-center gap-3"><button className="rounded-full bg-[#6366f1] px-5 py-3 text-xs font-semibold text-white">See the pattern</button><button className="rounded-full border border-[#dedbe2] px-5 py-3 text-xs font-semibold text-[#68636e]">Journal now</button></div></div><div className="relative min-h-[350px] overflow-hidden rounded-[32px] bg-[#e7e9f7] p-6 sm:p-9"><div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#f4cb75] opacity-80 blur-[1px]" /><div className="absolute -bottom-20 -left-8 h-72 w-72 rounded-full bg-[#b9c8ea] opacity-80 blur-[2px]" /><div className="relative flex h-full min-h-[300px] flex-col justify-between"><div className="flex items-center justify-between text-xs font-semibold text-[#4c506b]"><span>7-day mood line</span><span>10–16 Dec</span></div><div className="relative mt-10 h-44"><div className="absolute inset-x-0 top-1/2 border-t border-[#73799c]/25" /><svg viewBox="0 0 520 150" className="absolute inset-0 h-full w-full overflow-visible"><path d="M8 112 C 70 105, 88 58, 150 72 S 230 117, 280 85 S 360 30, 408 53 S 472 45, 512 20" fill="none" stroke="#5652c8" strokeWidth="5" strokeLinecap="round" /><circle cx="512" cy="20" r="7" fill="#5652c8" stroke="#f4f2ff" strokeWidth="4" /></svg></div><div className="flex justify-between text-[10px] text-[#737790]"><span>low energy</span><span>more settled</span></div><div className="rounded-2xl border border-white/60 bg-white/55 p-4 backdrop-blur"><p className="text-xs font-semibold text-[#3d4161]">The gentle read</p><p className="mt-1 text-sm leading-5 text-[#5e627a]">Your mood lifted after you gave yourself time before replying.</p></div></div></div></div><section className="mt-12 grid gap-4 border-t border-[#ece9e3] pt-6 sm:grid-cols-3"><div><p className="text-xs text-[#96919a]">Most present feeling</p><p className="mt-2 text-lg font-semibold">Calm</p></div><div><p className="text-xs text-[#96919a]">Common thread</p><p className="mt-2 text-lg font-semibold">Making space</p></div><div><p className="text-xs text-[#96919a]">Entries this month</p><p className="mt-2 text-lg font-semibold">9</p></div></section></main>
  </PreviewShell>;
}

function RhythmDesign() {
  return <PreviewShell>
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-12"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8b8790]">December 2026</p><h2 className="mt-2 text-4xl font-semibold tracking-[-0.06em]">Your rhythm</h2><p className="mt-3 text-sm text-[#77737d]">Consistency is a shape, not a score.</p></div><div className="flex items-center gap-2 rounded-full border border-[#e2dfe5] bg-white px-3 py-2 text-xs text-[#68636e]"><CalendarBlank size={15} /> This month <ArrowRight size={13} /></div></div><section className="mt-9 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]"><div className="rounded-[22px] border border-[#e8e5df] bg-white p-5 sm:p-7"><div className="flex items-center justify-between"><h3 className="font-semibold">December at a glance</h3><span className="text-xs text-[#96919a]">9 entries</span></div><div className="mt-7 grid grid-cols-7 gap-2 text-center text-[10px] text-[#9a969c]">{["M", "T", "W", "T", "F", "S", "S"].map((day, i) => <span key={`${day}-${i}`}>{day}</span>)}{Array.from({ length: 31 }, (_, index) => { const active = [0, 1, 3, 6, 7, 10, 11, 14, 15].includes(index); const strong = [3, 10, 14].includes(index); return <div key={index} className={`grid aspect-square place-items-center rounded-lg text-xs ${strong ? "bg-[#6366f1] font-semibold text-white" : active ? "bg-[#e7f0e7] text-[#47734e]" : "bg-[#f6f5f2] text-[#bbb7b5]"}`}>{index + 1}</div>; })}</div><div className="mt-6 flex items-center gap-4 text-[11px] text-[#96919a]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded bg-[#6366f1]" /> Selected</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded bg-[#e7f0e7]" /> Journalled</span></div></div><div className="space-y-4"><div className="rounded-[22px] bg-[#27252a] p-6 text-white"><div className="flex items-center gap-2 text-[#e8bd69]"><Fire size={18} weight="fill" /><span className="text-xs font-semibold uppercase tracking-[0.14em]">Current streak</span></div><p className="mt-7 text-5xl font-semibold tracking-[-0.06em]">4 <span className="text-base font-normal text-white/55">days</span></p><p className="mt-2 text-xs leading-5 text-white/55">One honest line is enough to keep the thread.</p></div><div className="rounded-[22px] border border-[#e8e5df] bg-white p-6"><div className="flex items-center gap-2 text-[#6366f1]"><TrendUp size={18} /><span className="text-xs font-semibold uppercase tracking-[0.14em]">A pattern to notice</span></div><p className="mt-5 text-lg font-semibold leading-6">You write most often after 9pm.</p><p className="mt-2 text-xs leading-5 text-[#89858d]">Evening seems to give you the most room to reflect.</p></div></div></section><section className="mt-4 grid gap-4 sm:grid-cols-3"><div className="rounded-[18px] border border-[#e8e5df] bg-white p-5"><p className="text-xs text-[#96919a]">Longest streak</p><p className="mt-3 text-2xl font-semibold">12 days</p></div><div className="rounded-[18px] border border-[#e8e5df] bg-white p-5"><p className="text-xs text-[#96919a]">Average entry</p><p className="mt-3 text-2xl font-semibold">146 words</p></div><div className="rounded-[18px] border border-[#e8e5df] bg-white p-5"><p className="text-xs text-[#96919a]">Days remaining</p><p className="mt-3 text-2xl font-semibold">21</p></div></section></main>
  </PreviewShell>;
}

function EditorialDesign() {
  return <PreviewShell tone="ink">
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-12"><div className="flex items-start justify-between border-b border-white/10 pb-8"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e8bd69]">Personal reflection / 2026</p><h2 className="mt-4 max-w-2xl text-5xl font-medium tracking-[-0.07em] sm:text-7xl">A month of making<br /><span className="text-[#e8bd69]">space.</span></h2></div><span className="hidden text-right text-xs text-white/40 sm:block">December<br />10, 2026</span></div><section className="mt-10 grid gap-10 lg:grid-cols-[0.75fr_1.25fr]"><div><p className="text-xs uppercase tracking-[0.16em] text-white/40">The headline</p><p className="mt-5 text-3xl leading-tight tracking-[-0.05em]">You&apos;re learning to pause before carrying everything at once.</p><div className="mt-10 border-l border-[#e8bd69] pl-4"><p className="text-xs leading-5 text-white/50">This is a reflection from your journal pattern, not a diagnosis or a score.</p></div></div><div><div className="flex items-center justify-between text-xs text-white/40"><span>Emotional texture</span><span>Last 30 days</span></div><div className="mt-5 space-y-4">{[{ label: "Steady", value: "42%", width: "w-[42%]", color: "bg-[#9ac7a0]" }, { label: "Hopeful", value: "28%", width: "w-[28%]", color: "bg-[#e8bd69]" }, { label: "Tender", value: "19%", width: "w-[19%]", color: "bg-[#b8c7d8]" }, { label: "Heavy", value: "11%", width: "w-[11%]", color: "bg-[#c38a91]" }].map((item) => <div key={item.label}><div className="flex justify-between text-sm"><span>{item.label}</span><span className="text-white/45">{item.value}</span></div><div className="mt-2 h-2 rounded-full bg-white/10"><div className={`h-2 rounded-full ${item.color} ${item.width}`} /></div></div>)}</div><div className="mt-10 grid grid-cols-2 gap-4 border-t border-white/10 pt-6"><div><p className="text-xs text-white/40">Journalled days</p><p className="mt-2 text-3xl font-semibold">18</p></div><div><p className="text-xs text-white/40">Words written</p><p className="mt-2 text-3xl font-semibold">12.4k</p></div></div></div></section><section className="mt-12 border-t border-white/10 pt-7"><div className="flex items-center justify-between"><p className="text-xs uppercase tracking-[0.16em] text-white/40">Three moments worth keeping</p><button className="flex items-center gap-2 text-xs font-semibold text-[#e8bd69]">Open journal <ArrowRight size={14} /></button></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{["The walk home", "A difficult yes", "A softer morning"].map((item, index) => <div key={item} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><span className="text-xs text-[#e8bd69]">0{index + 1}</span><p className="mt-8 text-sm font-semibold">{item}</p><p className="mt-2 text-xs leading-5 text-white/45">A small note from your recent entries.</p></div>)}</div></section></main>
  </PreviewShell>;
}

export default function MoodAnalysisDesignPreview() {
  const { isDarkMode, theme } = useAppTheme();

  return <div className={`min-h-screen ${theme.bg} font-sans antialiased`}>
    <div className="flex min-h-screen pb-20 sm:pb-0">
      <AppSidebar isDarkMode={isDarkMode} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} />
      <div className="relative min-w-0 flex-1 overflow-hidden px-4 py-5 sm:px-8 sm:py-8">
        <BackgroundDecor isDarkMode={isDarkMode} />
        <MobileBottomNav />
        <main className="relative z-10 mx-auto max-w-[1320px]">
          <header className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><Link href="/moodanalysis" className={`inline-flex items-center gap-2 text-xs font-semibold transition hover:text-[#2E5AAC] ${theme.textMuted}`}><ArrowLeft size={15} /> Back to current Mood analysis</Link><h1 className={`mt-4 text-2xl font-semibold tracking-[-0.04em] sm:text-3xl ${theme.textHeading}`}>Mood analysis design studies</h1><p className={`mt-1 max-w-2xl text-sm leading-6 ${theme.textMuted}`}>Four preview directions for the mood analysis experience. Quiet Paper is now applied to the production route.</p></div><div className={`rounded-full border px-3 py-2 text-xs ${isDarkMode ? "border-white/10 bg-white/5 text-white/60" : "border-[#dedbe2] bg-white text-[#77737d]"}`}>Preview route · no data changes</div></header>
          <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]"><aside className={`h-fit rounded-2xl border p-2 shadow-sm ${isDarkMode ? "border-white/10 bg-stone-900/70" : "border-[#e4e1e7] bg-white"}`}><p className={`px-3 pb-2 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] ${theme.textMuted}`}>Choose a direction</p>{designs.map((design) => <label key={design.key} htmlFor={`mood-design-${design.key}`} className={`block w-full cursor-pointer rounded-xl px-3 py-3 text-left transition ${theme.textMuted} hover:bg-black/5 dark:hover:bg-white/5`}><span className="text-[10px] font-semibold opacity-70">{design.number}</span><span className="mt-1 block text-sm font-semibold">{design.title}</span><span className="mt-1 block text-xs leading-5 opacity-70">{design.description}</span></label>)}</aside><section className="relative min-w-0"><input id="mood-design-paper" name="mood-design" type="radio" defaultChecked className="peer/paper sr-only" /><input id="mood-design-weather" name="mood-design" type="radio" className="peer/weather sr-only" /><input id="mood-design-rhythm" name="mood-design" type="radio" className="peer/rhythm sr-only" /><input id="mood-design-editorial" name="mood-design" type="radio" className="peer/editorial sr-only" /><div className="mb-3 flex items-center justify-between px-1"><div><span className={`text-xs font-semibold uppercase tracking-[0.16em] ${theme.textMuted}`}>Select a sample from the left</span><h2 className={`mt-1 text-lg font-semibold ${theme.textHeading}`}>Four mood analysis directions</h2></div><div className={`flex items-center gap-2 text-xs ${theme.textMuted}`}><Check size={14} className="text-[#4d9b67]" /> Native controls</div></div><article className="mt-5 hidden peer-checked/paper:block"><PaperDesign /></article><article className="mt-5 hidden peer-checked/weather:block"><WeatherDesign /></article><article className="mt-5 hidden peer-checked/rhythm:block"><RhythmDesign /></article><article className="mt-5 hidden peer-checked/editorial:block"><EditorialDesign /></article></section></div>
        </main>
      </div>
    </div>
  </div>;
}
