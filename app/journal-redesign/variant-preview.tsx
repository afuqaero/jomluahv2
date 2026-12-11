"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDots,
  ChatCircleDots,
  Check,
  Clock,
  Lightbulb,
  Notebook,
  PencilSimple,
  Sparkle,
} from "@phosphor-icons/react";
import { HappyEmoji, GoodEmoji, OkayEmoji, SadEmoji } from "../dashboard/ResponsiveAssets";

type Variant = "pastel-garden" | "sticker-notebook" | "midnight-cloud";
type PreviewVariant = Variant | "design-1" | "cartoon";

type Mood = {
  name: string;
  note: string;
  tint: string;
  icon: ReactNode;
};

const moods: Mood[] = [
  { name: "Happy", note: "A little sunshine", tint: "bg-[#fff0b8]", icon: <HappyEmoji className="h-9 w-9" /> },
  { name: "Good", note: "Steady is enough", tint: "bg-[#d8f2df]", icon: <GoodEmoji className="h-9 w-9" /> },
  { name: "Okay", note: "Taking it slowly", tint: "bg-[#d8effb]", icon: <OkayEmoji className="h-9 w-9" /> },
  { name: "Sad", note: "Be gentle today", tint: "bg-[#eadcff]", icon: <SadEmoji className="h-9 w-9" /> },
];

const entries = [
  { date: "Today · 9:14 AM", title: "A softer start", text: "The morning felt less rushed than usual. I made tea and let the day arrive slowly.", mood: "Good" },
  { date: "Yesterday · 8:42 PM", title: "Small wins count", text: "Finished the thing I had been avoiding. It was smaller than I imagined, but it still mattered.", mood: "Happy" },
  { date: "Monday · 10:06 PM", title: "Making room", text: "I do not have to solve everything tonight. Writing it down helped make the room feel quieter.", mood: "Okay" },
];

const variantLinks: Array<{ href: string; label: string; variant: PreviewVariant }> = [
  { href: "/journal-redesign", label: "Design 1", variant: "design-1" },
  { href: "/journal-redesign/design-2", label: "Design 2", variant: "pastel-garden" },
  { href: "/journal-redesign/design-3", label: "Design 3", variant: "sticker-notebook" },
  { href: "/journal-redesign/design-4", label: "Design 4", variant: "midnight-cloud" },
  { href: "/journal-redesign/design-5", label: "Cartoon", variant: "cartoon" },
];

function MoodBuddy({ mood, compact = false }: { mood: Mood; compact?: boolean }) {
  return (
    <div className={`relative grid place-items-center rounded-[38%] ${mood.tint} ${compact ? "h-16 w-16" : "h-24 w-24"}`} aria-hidden="true">
      <div className={compact ? "scale-75" : ""}>{mood.icon}</div>
      <span className="absolute -right-1 top-1 h-2.5 w-2.5 rounded-full bg-white/90" />
      <span className="absolute -left-2 bottom-4 h-2 w-2 rounded-full bg-white/90" />
    </div>
  );
}

export function PreviewPicker({ current }: { current: PreviewVariant }) {
  return (
    <nav className="flex flex-wrap items-center gap-2" aria-label="Journal redesign previews">
      {variantLinks.map((item) => {
        const isActive = item.variant === current;
        return (
          <Link key={item.href} href={item.href} className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${isActive ? "border-[#5f5de8] bg-[#5f5de8] text-white" : "border-[#dce2ed] bg-white text-[#68708e] hover:border-[#5f5de8] hover:text-[#5f5de8]"}`}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function PreviewBottomNav({ dark = false }: { dark?: boolean }) {
  const muted = dark ? "text-[#aeb9d8]" : "text-[#858aa3]";
  const active = dark ? "bg-[#eef1ff] text-[#273254]" : "bg-[#f0efff] text-[#5f5de8]";
  return (
    <nav className={`fixed inset-x-4 bottom-3 z-30 flex items-center justify-between gap-1 rounded-[24px] border px-2 py-2 shadow-[0_12px_30px_rgba(21,32,70,0.18)] lg:hidden ${dark ? "border-[#3b476d] bg-[#253052]" : "border-[#dfe4f3] bg-white/95"}`} aria-label="Preview navigation">
      <Link href="/chat" className={`flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 ${muted}`}><ChatCircleDots size={21} weight="duotone" /><span className="text-[10px]">Chat</span></Link>
      <Link href="/journal-redesign" className={`flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 ${active}`}><Notebook size={21} weight="duotone" /><span className="text-[10px] font-semibold">Journal</span></Link>
      <Link href="/memories" className={`flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 ${muted}`}><CalendarDots size={21} weight="duotone" /><span className="text-[10px]">Memory</span></Link>
      <Link href="/ideaboard" className={`flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 ${muted}`}><Lightbulb size={21} weight="duotone" /><span className="text-[10px]">Ideas</span></Link>
    </nav>
  );
}

function PastelGarden({ activeMood, selectMood }: { activeMood: Mood; selectMood: (name: string) => void }) {
  return (
    <div className="min-h-screen bg-[#eef5f5] text-[#233052]">
      <header className="mx-auto max-w-6xl px-5 pb-6 pt-6 sm:px-8 lg:px-12 lg:pt-10">
        <div className="flex items-center justify-between gap-4"><Link href="/journal" className="flex items-center gap-3" aria-label="Return to Journal"><span className="grid h-10 w-10 place-items-center rounded-[16px] bg-[#5f5de8] text-white"><Sparkle weight="fill" size={19} /></span><span className="text-lg font-semibold tracking-tight">JomLuah</span></Link><span className="hidden text-sm text-[#737e9d] sm:block">Thursday, 10 December</span></div>
        <div className="mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-sm font-medium text-[#737e9d]">A small garden for your thoughts</p><h1 className="mt-2 max-w-2xl text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">Notice what is growing today</h1></div><PreviewPicker current="pastel-garden" /></div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-5 pb-28 sm:px-8 lg:px-12 lg:pb-12">
        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[28px] border border-white bg-white p-6 shadow-[0_12px_28px_rgba(51,76,112,0.08)] sm:p-8"><div className="flex items-start justify-between gap-5"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#7b86a2]">Today&apos;s check-in</p><h2 className="mt-3 max-w-md text-3xl font-semibold leading-tight tracking-[-0.03em]">How does your day feel so far?</h2></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-[16px] bg-[#e9f5e8] text-[#5c9d72]"><PencilSimple size={20} weight="duotone" /></span></div><div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{moods.map((mood) => { const isActive = activeMood.name === mood.name; return <button key={mood.name} type="button" onClick={() => selectMood(mood.name)} aria-pressed={isActive} className={`rounded-[20px] border p-3 text-center transition-colors duration-200 ${isActive ? "border-[#5f5de8] bg-[#f0efff]" : "border-[#e4e9ed] bg-[#fbfcfb] hover:border-[#b8c8d2]"}`}><span className="mx-auto block w-fit"><MoodBuddy mood={mood} compact /></span><span className="mt-3 block text-sm font-semibold text-[#34405f]">{mood.name}</span></button>; })}</div><button type="button" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8] hover:text-[#4642c9]">Open a blank page <ArrowRight size={17} weight="bold" /></button></div>
          <div className="relative overflow-hidden rounded-[28px] bg-[#dceff0] p-7 sm:p-8"><div className="relative z-10 flex h-full min-h-64 flex-col justify-between gap-8"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#668c93]">A note from your buddy</p><p className="mt-5 max-w-sm text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#29465a]">{activeMood.note}. One line is enough to begin.</p></div><div className="flex items-end justify-between gap-4"><span className="text-sm text-[#668c93]">No perfect words needed</span><MoodBuddy mood={activeMood} /></div></div><span className="absolute -bottom-12 -right-8 h-36 w-36 rounded-full border-[18px] border-[#c2e4da]" /><span className="absolute right-24 top-8 h-3 w-3 rounded-full bg-[#f0c9db]" /></div>
        </section>

        <section><div className="flex items-end justify-between gap-4 px-1"><div><p className="text-sm text-[#7b86a2]">Keep the little moments</p><h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em]">Recent entries</h2></div><button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-[#5f5de8]">View all <ArrowRight size={16} weight="bold" /></button></div><div className="mt-4 grid gap-4 lg:grid-cols-3">{entries.map((entry, index) => { const mood = moods.find((item) => item.name === entry.mood) ?? moods[1]; const cardTint = ["bg-[#ffffff]", "bg-[#fffaf0]", "bg-[#f7f4ff]"][index]; return <article key={entry.title} className={`rounded-[24px] border border-white p-5 shadow-[0_10px_24px_rgba(51,76,112,0.06)] ${cardTint}`}><div className="flex items-start justify-between gap-3"><span className="text-xs text-[#8993ac]">{entry.date}</span><MoodBuddy mood={mood} compact /></div><h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-[#2e3b5c]">{entry.title}</h3><p className="mt-2 text-sm leading-6 text-[#6b7793]">{entry.text}</p><div className="mt-5 flex items-center gap-2 text-xs font-medium text-[#8993ac]"><Clock size={14} /> {entry.mood} day</div></article>; })}</div></section>
        <section className="rounded-[28px] border border-white bg-[#dce9f7] p-6 sm:p-8"><div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#7185ab]">This week</p><h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#2d4168]">Small notes add up</h2></div><CalendarDots size={28} weight="duotone" className="text-[#5f5de8]" /></div><div className="mt-7 flex h-20 items-end gap-2">{[24, 38, 30, 52, 42, 62, 34].map((height, index) => <span key={index} className={`flex-1 rounded-t-[10px] ${index === 5 ? "bg-[#5f5de8]" : "bg-[#a9bfdc]"}`} style={{ height }} />)}</div><div className="mt-3 flex justify-between text-xs text-[#7185ab]"><span>Monday</span><span>Today</span><span>Sunday</span></div></section>
      </main>
      <PreviewBottomNav />
    </div>
  );
}

function StickerNotebook({ activeMood, selectMood }: { activeMood: Mood; selectMood: (name: string) => void }) {
  return (
    <div className="min-h-screen bg-[#f4f1e9] text-[#1f2b4b]">
      <header className="border-b border-[#d7d2c7] bg-[#24345e] text-white"><div className="mx-auto max-w-6xl px-5 pb-7 pt-6 sm:px-8 lg:px-12 lg:pt-9"><div className="flex items-center justify-between gap-4"><Link href="/journal" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[16px] border border-white/25 bg-white/10"><Notebook size={20} weight="duotone" /></span><span className="text-lg font-semibold">JomLuah</span></Link><span className="hidden text-sm text-white/65 sm:block">Thursday, 10 December</span></div><div className="mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-sm text-[#c9d5f5]">Your private notebook</p><h1 className="mt-2 text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">Today&apos;s page can be messy</h1></div><PreviewPicker current="sticker-notebook" /></div></div></header>
      <main className="mx-auto max-w-6xl space-y-6 px-5 pb-28 pt-6 sm:px-8 lg:px-12 lg:pb-12 lg:pt-10">
        <section className="rounded-[26px] border border-dashed border-[#b7bdcf] bg-[#fffdf7] p-6 shadow-[0_8px_0_rgba(36,52,94,0.08)] sm:p-8"><div className="flex items-start justify-between gap-5"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#73788c]">Page one</p><h2 className="mt-3 max-w-lg text-3xl font-semibold leading-tight tracking-[-0.03em]">What is taking up a little space in your head?</h2></div><span className="rotate-3 rounded-[8px] border border-[#c5d7f2] bg-[#dce9fb] px-3 py-2 text-xs font-semibold text-[#38578f]">Start here</span></div><div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{moods.map((mood, index) => { const isActive = activeMood.name === mood.name; return <button key={mood.name} type="button" onClick={() => selectMood(mood.name)} aria-pressed={isActive} className={`relative rounded-[18px] border p-4 text-left transition-colors duration-200 ${index % 2 === 0 ? "rotate-[-1deg]" : "rotate-[1deg]"} ${isActive ? "border-[#5f5de8] bg-[#eef0ff]" : "border-[#e3ded1] bg-[#fffaf0] hover:border-[#8d98b5]"}`}><span className="block w-fit"><MoodBuddy mood={mood} compact /></span><span className="mt-3 block text-sm font-semibold">{mood.name}</span><span className="mt-1 block text-xs text-[#7c8191]">{mood.note}</span>{isActive && <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[#5f5de8] text-white"><Check size={12} weight="bold" /></span>}</button>; })}</div><button type="button" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8]">Open a blank page <ArrowRight size={17} weight="bold" /></button></section>
        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]"><div className="rounded-[26px] border border-[#d7d2c7] bg-[#fffdf7] p-6 sm:p-8"><div className="flex items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#73788c]">Recent pages</p><h2 className="mt-2 text-2xl font-semibold">A few things you left here</h2></div><PencilSimple size={25} weight="duotone" className="text-[#5f5de8]" /></div><div className="mt-6 space-y-3">{entries.map((entry, index) => <article key={entry.title} className={`rounded-[16px] border border-[#e3ded1] p-4 ${["bg-[#fff4c8]", "bg-[#e9e4ff]", "bg-[#dff2ee]"][index]}`}><div className="flex items-center justify-between gap-4"><h3 className="font-semibold">{entry.title}</h3><span className="text-xs text-[#777d8f]">{entry.date.split(" · ")[0]}</span></div><p className="mt-2 text-sm leading-6 text-[#5f6880]">{entry.text}</p></article>)}</div></div><div className="rounded-[26px] border border-[#b9c9e9] bg-[#dce9fb] p-6 sm:p-8"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#53698e]">A quiet prompt</p><p className="mt-5 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#293c64]">You do not need to make sense of everything before you write it down.</p><div className="mt-8 flex items-end justify-between gap-4"><span className="text-sm text-[#53698e]">Selected mood: {activeMood.name}</span><MoodBuddy mood={activeMood} /></div></div></section>
        <section className="flex flex-col gap-4 rounded-[26px] border border-[#c8d2e4] bg-[#eef3fc] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#6d7da2]">Writing rhythm</p><h2 className="mt-2 text-2xl font-semibold text-[#293c64]">A page here, a page there</h2></div><div className="flex items-center gap-2 text-sm text-[#6d7da2]"><CalendarDots size={24} weight="duotone" className="text-[#5f5de8]" /> 4 pages this week</div></section>
      </main>
      <PreviewBottomNav />
    </div>
  );
}

function MidnightCloud({ activeMood, selectMood }: { activeMood: Mood; selectMood: (name: string) => void }) {
  return (
    <div className="min-h-screen bg-[#17203b] text-[#f6f4ed]">
      <header className="mx-auto max-w-6xl px-5 pb-8 pt-6 sm:px-8 lg:px-12 lg:pt-10"><div className="flex items-center justify-between gap-4"><Link href="/journal" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[16px] bg-[#eef1ff] text-[#334276]"><Sparkle weight="fill" size={19} /></span><span className="text-lg font-semibold">JomLuah</span></Link><span className="hidden text-sm text-[#aeb9d8] sm:block">Thursday, 10 December</span></div><div className="mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-sm text-[#aeb9d8]">A softer place to land</p><h1 className="mt-2 max-w-2xl text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">Keep what today had to say</h1></div><PreviewPicker current="midnight-cloud" /></div></header>
      <main className="mx-auto max-w-6xl space-y-5 px-5 pb-28 sm:px-8 lg:px-12 lg:pb-12"><section className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]"><div className="rounded-[28px] border border-[#39476d] bg-[#222d4e] p-6 sm:p-8"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#aeb9d8]">Your mood, in one word</p><h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em]">How are you arriving today?</h2><div className="mt-7 space-y-2">{moods.map((mood) => { const isActive = activeMood.name === mood.name; return <button key={mood.name} type="button" onClick={() => selectMood(mood.name)} aria-pressed={isActive} className={`flex w-full items-center gap-3 rounded-[16px] border p-3 text-left transition-colors duration-200 ${isActive ? "border-[#eef1ff] bg-[#eef1ff] text-[#273254]" : "border-[#3d4b70] bg-[#2a365b] text-[#f6f4ed] hover:border-[#6f7eb3]"}`}><span className="shrink-0"><MoodBuddy mood={mood} compact /></span><span><span className="block text-sm font-semibold">{mood.name}</span><span className={`mt-0.5 block text-xs ${isActive ? "text-[#68749b]" : "text-[#aeb9d8]"}`}>{mood.note}</span></span>{isActive && <Check className="ml-auto" size={18} weight="bold" />}</button>; })}</div></div><div className="relative overflow-hidden rounded-[28px] bg-[#eef1ff] p-7 text-[#273254] sm:p-10"><span className="absolute right-8 top-8 h-2 w-2 rounded-full bg-[#5f5de8]" /><span className="absolute right-20 top-16 h-1.5 w-1.5 rounded-full bg-[#7aa5d8]" /><div className="relative z-10 flex min-h-64 flex-col justify-between gap-8"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#6c78a0]">A note for the page</p><p className="mt-5 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em]">{activeMood.note}. You can take the day one honest sentence at a time.</p></div><div className="flex items-end justify-between gap-4"><button type="button" className="inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8]">Write a line <ArrowRight size={17} weight="bold" /></button><MoodBuddy mood={activeMood} /></div></div></div></section><section><div className="flex items-end justify-between gap-4 px-1"><div><p className="text-sm text-[#aeb9d8]">Words from recent days</p><h2 className="mt-1 text-2xl font-semibold">Recent entries</h2></div><button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-[#cbd3f5]">View all <ArrowRight size={16} weight="bold" /></button></div><div className="mt-4 grid gap-4 lg:grid-cols-3">{entries.map((entry, index) => { const mood = moods.find((item) => item.name === entry.mood) ?? moods[1]; return <article key={entry.title} className="rounded-[24px] border border-[#39476d] bg-[#222d4e] p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs text-[#aeb9d8]">{entry.date}</span><span className={`h-2.5 w-2.5 rounded-full ${["bg-[#f5ca58]", "bg-[#7bd49c]", "bg-[#75c3ea]"][index]}`} /></div><h3 className="mt-5 text-xl font-semibold">{entry.title}</h3><p className="mt-2 text-sm leading-6 text-[#c0c8df]">{entry.text}</p><div className="mt-6 flex items-center gap-2 text-xs text-[#aeb9d8]"><span className="grid h-8 w-8 place-items-center rounded-[12px] bg-[#303d63]"><Clock size={14} /></span>{entry.mood} day</div></article>; })}</div></section><section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><div className="rounded-[26px] border border-[#39476d] bg-[#222d4e] p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#aeb9d8]">Your writing rhythm</p><h2 className="mt-2 text-2xl font-semibold">Quiet consistency counts</h2></div><CalendarDots size={27} weight="duotone" className="text-[#cbd3f5]" /></div><div className="mt-7 flex h-20 items-end gap-2">{[24, 38, 30, 52, 42, 62, 34].map((height, index) => <span key={index} className={`flex-1 rounded-t-[10px] ${index === 5 ? "bg-[#cbd3f5]" : "bg-[#4a5a85]"}`} style={{ height }} />)}</div><div className="mt-3 flex justify-between text-xs text-[#aeb9d8]"><span>Monday</span><span>Today</span><span>Sunday</span></div></div><div className="rounded-[26px] bg-[#5f5de8] p-6 sm:p-8"><Sparkle size={24} weight="duotone" /><p className="mt-8 text-2xl font-semibold leading-tight">A quiet page can hold a loud day</p><p className="mt-4 text-sm leading-6 text-white/75">Come back whenever you need a little room to put things down.</p></div></section></main>
      <PreviewBottomNav dark />
    </div>
  );
}

export default function JournalRedesignVariant({ variant }: { variant: Variant }) {
  const [selectedMood, setSelectedMood] = useState("Good");
  const activeMood = moods.find((mood) => mood.name === selectedMood) ?? moods[1];
  const selectMood = (name: string) => setSelectedMood(name);

  if (variant === "pastel-garden") return <PastelGarden activeMood={activeMood} selectMood={selectMood} />;
  if (variant === "sticker-notebook") return <StickerNotebook activeMood={activeMood} selectMood={selectMood} />;
  return <MidnightCloud activeMood={activeMood} selectMood={selectMood} />;
}
