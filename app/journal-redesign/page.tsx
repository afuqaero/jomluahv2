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

type Mood = {
  name: string;
  note: string;
  card: string;
  icon: ReactNode;
};

const moods: Mood[] = [
  { name: "Happy", note: "A little sunshine", card: "bg-[#fff1bd]", icon: <HappyEmoji className="h-10 w-10" /> },
  { name: "Good", note: "Steady is enough", card: "bg-[#d8f3df]", icon: <GoodEmoji className="h-10 w-10" /> },
  { name: "Okay", note: "Taking it slowly", card: "bg-[#d8effb]", icon: <OkayEmoji className="h-10 w-10" /> },
  { name: "Sad", note: "Be gentle today", card: "bg-[#eadcff]", icon: <SadEmoji className="h-10 w-10" /> },
];

const entries = [
  { date: "Today · 9:14 AM", title: "A softer start", text: "The morning felt less rushed than usual. I made tea and let the day arrive slowly.", mood: "Good", tint: "bg-[#e4f7ea]" },
  { date: "Yesterday · 8:42 PM", title: "Small wins count", text: "Finished the thing I had been avoiding. It was smaller than I imagined, but it still mattered.", mood: "Happy", tint: "bg-[#fff4ce]" },
  { date: "Monday · 10:06 PM", title: "Making room", text: "I do not have to solve everything tonight. Writing it down helped make the room feel quieter.", mood: "Okay", tint: "bg-[#e2f3fc]" },
];

function Buddy({ mood }: { mood: Mood }) {
  return (
    <div className={`relative grid h-28 w-28 place-items-center rounded-[38%] ${mood.card} rotate-[-5deg] shadow-[0_12px_0_rgba(46,52,112,0.08)]`} aria-hidden="true">
      <div className="rotate-[5deg]">{mood.icon}</div>
      <span className="absolute -right-2 top-2 h-3 w-3 rounded-full bg-white/90" />
      <span className="absolute -left-3 bottom-5 h-2 w-2 rounded-full bg-white/90" />
    </div>
  );
}

function PreviewRail() {
  return (
    <aside className="hidden w-20 shrink-0 flex-col items-center justify-between border-r border-[#dfe4f3] bg-white/70 py-7 lg:flex" aria-label="Preview navigation">
      <div className="flex flex-col items-center gap-10">
        <div className="grid h-11 w-11 place-items-center rounded-[18px] bg-[#5f5de8] text-white shadow-[0_8px_0_rgba(95,93,232,0.16)]">
          <Sparkle weight="fill" size={22} />
        </div>
        <nav className="flex flex-col items-center gap-6 text-[#8b91a8]" aria-label="Preview pages">
          <Link href="/chat" aria-label="Companion AI" className="transition-colors hover:text-[#5f5de8]"><ChatCircleDots size={25} weight="duotone" /></Link>
          <Link href="/journal-redesign" aria-label="Journal preview" className="text-[#5f5de8]"><Notebook size={25} weight="duotone" /></Link>
          <Link href="/memories" aria-label="Memory" className="transition-colors hover:text-[#5f5de8]"><CalendarDots size={25} weight="duotone" /></Link>
          <Link href="/ideaboard" aria-label="Ideas" className="transition-colors hover:text-[#5f5de8]"><Lightbulb size={25} weight="duotone" /></Link>
        </nav>
      </div>
      <span className="-rotate-90 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a1a6ba]">Preview</span>
    </aside>
  );
}

export default function JournalRedesignPreview() {
  const [selectedMood, setSelectedMood] = useState("Good");
  const activeMood = moods.find((mood) => mood.name === selectedMood) ?? moods[1];

  return (
    <div className="min-h-screen bg-[#edf1fa] font-sans text-[#202548]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <PreviewRail />

        <main className="min-w-0 flex-1 pb-28 lg:pb-12">
          <section className="relative overflow-hidden rounded-b-[40px] bg-[#5f5de8] px-6 pb-28 pt-6 text-white shadow-[0_18px_0_rgba(95,93,232,0.08)] sm:px-10 lg:rounded-bl-[48px] lg:px-14 lg:pb-32">
            <div className="relative z-10 flex items-center justify-between">
              <Link href="/journal" className="flex items-center gap-3" aria-label="Return to Journal">
                <span className="grid h-10 w-10 place-items-center rounded-[16px] border border-white/30 bg-white/15"><Sparkle weight="fill" size={20} /></span>
                <span className="text-lg font-semibold tracking-tight">JomLuah</span>
              </Link>
              <span className="rounded-full border border-white/25 bg-white/12 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/85">Redesign preview</span>
            </div>

            <div className="relative z-10 mt-14 grid items-end gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="max-w-2xl text-left">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Your private journal</p>
                <h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">A little room for how today feels</h1>
                <p className="mt-5 max-w-lg text-sm leading-6 text-white/75 sm:text-base">Write the small things down. They are often the ones that help you understand yourself.</p>
              </div>
              <div className="hidden justify-center lg:flex">
                <div className="relative">
                  <Buddy mood={activeMood} />
                  <span className="absolute -bottom-8 -left-8 rotate-[-7deg] text-3xl text-[#ffd76a]">✦</span>
                  <span className="absolute -right-10 top-0 text-2xl text-[#b8f1d1]">•</span>
                </div>
              </div>
            </div>
          </section>

          <div className="relative z-10 mx-auto -mt-14 max-w-6xl space-y-6 px-5 sm:px-10 lg:px-14">
            <section className="grid gap-6 rounded-[28px] border border-white/80 bg-white p-6 shadow-[0_18px_40px_rgba(54,63,121,0.10)] sm:p-8 lg:grid-cols-[1.15fr_0.85fr]" aria-labelledby="mood-prompt">
              <div className="text-left">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#858aa3]">Start with how you feel</p>
                    <h2 id="mood-prompt" className="mt-3 max-w-md text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#202548]">What is on your mind today?</h2>
                  </div>
                  <span className="hidden h-10 w-10 place-items-center rounded-[14px] bg-[#f0efff] text-[#5f5de8] sm:grid"><PencilSimple size={19} weight="duotone" /></span>
                </div>

                <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {moods.map((mood) => {
                    const isActive = activeMood.name === mood.name;
                    return (
                      <button
                        key={mood.name}
                        type="button"
                        onClick={() => setSelectedMood(mood.name)}
                        aria-pressed={isActive}
                        className={`rounded-[20px] border p-4 text-left transition-[transform,background-color,border-color] duration-200 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5f5de8] ${isActive ? "border-[#5f5de8] bg-[#f0efff]" : "border-[#e7e9f1] bg-[#fafbfe]"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {mood.icon}
                          {isActive && <span className="grid h-5 w-5 place-items-center rounded-full bg-[#5f5de8] text-white"><Check size={12} weight="bold" /></span>}
                        </div>
                        <p className="mt-4 text-sm font-semibold text-[#2b3155]">{mood.name}</p>
                        <p className="mt-1 text-[11px] leading-4 text-[#8b91a8]">{mood.note}</p>
                      </button>
                    );
                  })}
                </div>

                <button type="button" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8] transition-colors hover:text-[#4542c8]">
                  Open a blank page <ArrowRight size={17} weight="bold" />
                </button>
              </div>

              <div className="relative overflow-hidden rounded-[24px] bg-[#e9e8ff] p-6 text-left">
                <span className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#d0cdfc]" />
                <span className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-[#c7f0e2]" />
                <div className="relative z-10 flex h-full flex-col justify-between gap-8">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7775b9]">Your mood buddy says</p>
                    <p className="mt-4 max-w-xs text-2xl font-semibold leading-tight tracking-[-0.03em] text-[#30335f]">“{activeMood.note}. You can start with one honest line.”</p>
                  </div>
                  <div className="flex items-end justify-between gap-4">
                    <span className="text-xs font-medium text-[#7775b9]">No perfect words needed</span>
                    <Buddy mood={activeMood} />
                  </div>
                </div>
              </div>
            </section>

            <section className="text-left" aria-labelledby="recent-entries">
              <div className="flex items-end justify-between gap-4 px-1">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#858aa3]">Keep the little moments</p>
                  <h2 id="recent-entries" className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#202548]">Recent entries</h2>
                </div>
                <button type="button" className="hidden items-center gap-1 text-sm font-semibold text-[#5f5de8] sm:inline-flex">View all <ArrowRight size={16} weight="bold" /></button>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                {entries.map((entry) => {
                  const mood = moods.find((item) => item.name === entry.mood) ?? moods[1];
                  return (
                    <article key={entry.title} className={`relative overflow-hidden rounded-[24px] border border-white/80 ${entry.tint} p-5 shadow-[0_10px_26px_rgba(54,63,121,0.06)] transition-transform duration-200 hover:-translate-y-1`}>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-[11px] font-medium text-[#7f849b]">{entry.date}</span>
                        <span className="grid h-9 w-9 place-items-center rounded-[13px] bg-white/75">{mood.icon}</span>
                      </div>
                      <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-[#2c3155]">{entry.title}</h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#68708e]">{entry.text}</p>
                      <div className="mt-6 flex items-center gap-2 text-xs font-medium text-[#858aa3]"><Clock size={14} /> {entry.mood} day</div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="grid gap-4 pb-6 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="rounded-[24px] bg-[#dce8fb] p-6 text-left sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6f7eaa]">Your writing rhythm</p>
                    <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#26345b]">Small notes add up</h2>
                  </div>
                  <CalendarDots size={28} weight="duotone" className="text-[#5f5de8]" />
                </div>
                <div className="mt-7 flex items-end gap-2">
                  {[24, 38, 30, 52, 42, 62, 34].map((height, index) => <span key={index} className={`flex-1 rounded-t-[10px] ${index === 5 ? "bg-[#5f5de8]" : "bg-[#aabce6]"}`} style={{ height }} />)}
                </div>
                <div className="mt-3 flex justify-between text-[11px] font-medium text-[#7b87ad]"><span>Mon</span><span>Today</span><span>Sun</span></div>
              </div>
              <div className="rounded-[24px] bg-[#2d3260] p-6 text-left text-white sm:p-7">
                <Sparkle size={23} weight="duotone" className="text-[#ffd76a]" />
                <p className="mt-8 text-2xl font-semibold leading-tight tracking-[-0.03em]">One page at a time is still progress</p>
                <p className="mt-4 text-sm leading-6 text-white/65">Come back whenever you need a quieter place to sort through the day.</p>
              </div>
            </section>
          </div>
        </main>

        <nav className="fixed inset-x-4 bottom-3 z-30 flex items-center justify-between gap-1 rounded-[24px] border border-[#dfe4f3] bg-white/95 px-2 py-2 shadow-[0_12px_30px_rgba(54,63,121,0.14)] backdrop-blur-xl lg:hidden" aria-label="Preview navigation">
          <Link href="/chat" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#8b91a8]"><ChatCircleDots size={22} weight="duotone" /><span className="text-[10px]">Chat</span></Link>
          <Link href="/journal-redesign" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] bg-[#f0efff] py-1 text-[#5f5de8]"><Notebook size={22} weight="duotone" /><span className="text-[10px] font-semibold">Journal</span></Link>
          <Link href="/memories" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#8b91a8]"><CalendarDots size={22} weight="duotone" /><span className="text-[10px]">Memory</span></Link>
          <Link href="/ideaboard" className="flex flex-1 flex-col items-center gap-1 rounded-[16px] py-1 text-[#8b91a8]"><Lightbulb size={22} weight="duotone" /><span className="text-[10px]">Ideas</span></Link>
        </nav>
      </div>
    </div>
  );
}
