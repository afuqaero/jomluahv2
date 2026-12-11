"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDots, ChatCircleDots, Check, Clock, Lightbulb, Notebook, PencilSimple, Sparkle } from "@phosphor-icons/react";
import { HappyEmoji, GoodEmoji, OkayEmoji, SadEmoji } from "../dashboard/ResponsiveAssets";
import { PreviewPicker } from "./variant-preview";

type Mood = {
  name: string;
  note: string;
  tint: string;
  icon: ReactNode;
};

const moods: Mood[] = [
  { name: "Happy", note: "A little sunshine", tint: "bg-[#ffd66b]", icon: <HappyEmoji className="h-12 w-12" /> },
  { name: "Good", note: "Steady is enough", tint: "bg-[#7bd889]", icon: <GoodEmoji className="h-12 w-12" /> },
  { name: "Okay", note: "Taking it slowly", tint: "bg-[#8bd4f0]", icon: <OkayEmoji className="h-12 w-12" /> },
  { name: "Sad", note: "Be gentle today", tint: "bg-[#b494ee]", icon: <SadEmoji className="h-12 w-12" /> },
];

const entries = [
  { date: "Today · 9:14 AM", title: "A softer start", text: "The morning felt less rushed than usual. I made tea and let the day arrive slowly.", mood: "Good", tint: "bg-[#e1f6e5]" },
  { date: "Yesterday · 8:42 PM", title: "Small wins count", text: "Finished the thing I had been avoiding. It was smaller than I imagined, but it still mattered.", mood: "Happy", tint: "bg-[#fff3c9]" },
  { date: "Monday · 10:06 PM", title: "Making room", text: "I do not have to solve everything tonight. Writing it down helped make the room feel quieter.", mood: "Okay", tint: "bg-[#e1f3fb]" },
];

function Character({ mood, size = "large" }: { mood: Mood; size?: "large" | "small" }) {
  const isSmall = size === "small";
  return (
    <div className={`relative grid place-items-center rounded-[42%] border-[3px] border-white/80 ${mood.tint} ${isSmall ? "h-16 w-16" : "h-32 w-32 shadow-[0_8px_0_rgba(47,52,112,0.10)]"}`} aria-hidden="true">
      <div className={isSmall ? "scale-75" : ""}>{mood.icon}</div>
      <span className="absolute -right-2 top-2 h-3 w-3 rounded-full bg-white" />
      <span className="absolute -left-3 bottom-5 h-2 w-2 rounded-full bg-white" />
    </div>
  );
}

function CharacterRow({ activeMood }: { activeMood: Mood }) {
  const friends = moods.filter((mood) => mood.name !== activeMood.name);
  return (
    <div className="relative flex items-end justify-center gap-3 sm:gap-5" aria-label="Mood buddies">
      <div className="mb-2 rotate-[-8deg]"><Character mood={friends[0]} size="small" /></div>
      <div className="relative z-10"><Character mood={activeMood} /><span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#5f5de8] shadow-[0_4px_0_rgba(47,52,112,0.08)]">Today&apos;s buddy</span></div>
      <div className="mb-4 rotate-[7deg]"><Character mood={friends[1]} size="small" /></div>
      <div className="absolute -right-1 top-1 hidden rotate-12 text-3xl text-[#ffd66b] sm:block">✦</div>
      <div className="absolute -left-1 top-7 hidden text-2xl text-[#f4a4c3] sm:block">•</div>
    </div>
  );
}

function CartoonBottomNav() {
  return (
    <nav className="fixed inset-x-4 bottom-3 z-30 flex items-center justify-between gap-1 rounded-[24px] border border-[#dfe4f3] bg-white/95 px-2 py-2 shadow-[0_12px_30px_rgba(54,63,121,0.14)] lg:hidden" aria-label="Preview navigation">
      <Link href="/chat" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#858aa3]"><ChatCircleDots size={21} weight="duotone" /><span className="text-[10px]">Chat</span></Link>
      <Link href="/journal-redesign/design-5" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] bg-[#f0efff] py-1 text-[#5f5de8]"><Notebook size={21} weight="duotone" /><span className="text-[10px] font-semibold">Journal</span></Link>
      <Link href="/memories" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#858aa3]"><CalendarDots size={21} weight="duotone" /><span className="text-[10px]">Memory</span></Link>
      <Link href="/ideaboard" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#858aa3]"><Lightbulb size={21} weight="duotone" /><span className="text-[10px]">Ideas</span></Link>
    </nav>
  );
}

export default function CartoonJournalPreview() {
  const [selectedMood, setSelectedMood] = useState("Good");
  const activeMood = moods.find((mood) => mood.name === selectedMood) ?? moods[1];

  return (
    <div className="min-h-screen bg-[#edf1fa] font-sans text-[#202548]">
      <main className="min-w-0 pb-28 lg:pb-12">
        <section className="relative overflow-hidden rounded-b-[42px] bg-[#5f5de8] px-5 pb-28 pt-6 text-white sm:px-10 lg:rounded-bl-[52px] lg:px-16 lg:pb-32">
          <div className="relative z-10 flex items-center justify-between gap-4"><Link href="/journal" className="flex items-center gap-3" aria-label="Return to Journal"><span className="grid h-10 w-10 place-items-center rounded-[16px] border border-white/30 bg-white/15"><Sparkle weight="fill" size={20} /></span><span className="text-lg font-semibold tracking-tight">JomLuah</span></Link><span className="hidden rounded-full border border-white/25 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white/85 sm:block">Cartoon preview</span></div>
          <div className="relative z-10 mx-auto mt-12 max-w-6xl"><div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between"><div className="max-w-xl text-left"><p className="text-sm font-medium text-white/75">Your private journal</p><h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-6xl">Your feelings have a little company</h1><p className="mt-5 max-w-lg text-sm leading-6 text-white/75 sm:text-base">Pick the buddy that feels closest, then give the day one honest line.</p></div><div className="rounded-[32px] border border-white/20 bg-white/10 px-8 pb-8 pt-7"><CharacterRow activeMood={activeMood} /></div></div></div>
        </section>

        <div className="relative z-10 mx-auto -mt-14 max-w-6xl space-y-6 px-5 sm:px-10 lg:px-16">
          <section className="rounded-[30px] border border-white bg-white p-6 shadow-[0_18px_40px_rgba(54,63,121,0.10)] sm:p-8" aria-labelledby="cartoon-mood-prompt"><div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#858aa3]">Start with how you feel</p><h2 id="cartoon-mood-prompt" className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em]">Which little face matches your day?</h2></div><div className="flex items-center gap-2 rounded-full bg-[#fff4ca] px-3 py-2 text-xs font-semibold text-[#75602c]"><Sparkle size={15} weight="fill" /> No right answer</div></div><div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">{moods.map((mood) => { const isActive = activeMood.name === mood.name; return <button key={mood.name} type="button" onClick={() => setSelectedMood(mood.name)} aria-pressed={isActive} className={`relative rounded-[22px] border p-4 text-center transition-[background-color,border-color,transform] duration-200 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5f5de8] ${isActive ? "border-[#5f5de8] bg-[#f0efff]" : "border-[#e7e9f1] bg-[#fafbfe]"}`}><span className="mx-auto block w-fit"><Character mood={mood} size="small" /></span><span className="mt-3 block text-sm font-semibold text-[#2b3155]">{mood.name}</span><span className="mt-1 block text-[11px] text-[#8b91a8]">{mood.note}</span>{isActive && <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[#5f5de8] text-white"><Check size={12} weight="bold" /></span>}</button>; })}</div><button type="button" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8]">Open a blank page <ArrowRight size={17} weight="bold" /></button></section>

          <section aria-labelledby="cartoon-recent-entries"><div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#858aa3]">Keep the little moments</p><h2 id="cartoon-recent-entries" className="mt-2 text-2xl font-semibold tracking-[-0.03em]">Recent entries</h2></div><div className="flex items-center gap-2 text-sm text-[#858aa3]"><span className="h-2 w-2 rounded-full bg-[#7bd889]" /> Three gentle check-ins</div></div><div className="mt-4 grid gap-4 lg:grid-cols-3">{entries.map((entry) => { const mood = moods.find((item) => item.name === entry.mood) ?? moods[1]; return <article key={entry.title} className={`rounded-[24px] border border-white p-5 shadow-[0_10px_24px_rgba(54,63,121,0.06)] ${entry.tint}`}><div className="flex items-start justify-between gap-3"><span className="text-xs text-[#7f849b]">{entry.date}</span><Character mood={mood} size="small" /></div><h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-[#2c3155]">{entry.title}</h3><p className="mt-2 text-sm leading-6 text-[#68708e]">{entry.text}</p><div className="mt-5 flex items-center gap-2 text-xs font-medium text-[#858aa3]"><Clock size={14} /> {entry.mood} day</div></article>; })}</div></section>

          <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]"><div className="rounded-[26px] bg-[#dce8fb] p-6 sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#6f7eaa]">Your writing rhythm</p><h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#26345b]">Small notes add up</h2></div><CalendarDots size={28} weight="duotone" className="text-[#5f5de8]" /></div><div className="mt-7 flex h-20 items-end gap-2">{[24, 38, 30, 52, 42, 62, 34].map((height, index) => <span key={index} className={`flex-1 rounded-t-[10px] ${index === 5 ? "bg-[#5f5de8]" : "bg-[#aabce6]"}`} style={{ height }} />)}</div><div className="mt-3 flex justify-between text-[11px] text-[#7b87ad]"><span>Monday</span><span>Today</span><span>Sunday</span></div></div><div className="rounded-[26px] bg-[#2d3260] p-6 text-white sm:p-7"><PencilSimple size={23} weight="duotone" className="text-[#ffd66b]" /><p className="mt-8 text-2xl font-semibold leading-tight tracking-[-0.03em]">The page is here when you are ready</p><p className="mt-4 text-sm leading-6 text-white/65">Your mood buddy will keep the seat warm.</p></div></section>
        </div>
        <div className="mx-auto mt-5 max-w-6xl px-5 sm:px-10 lg:px-16"><PreviewPicker current="cartoon" /></div>
      </main>
      <CartoonBottomNav />
    </div>
  );
}
