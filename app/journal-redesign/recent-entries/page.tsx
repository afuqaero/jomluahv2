"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarBlank, Clock, MagnifyingGlass, PencilSimple, Sparkle } from "@phosphor-icons/react";
import { useState } from "react";

const quotes = [
  { text: "Steady is enough. You can start with one honest line.", source: "JomLuah companion" },
  { text: "A small note can make a noisy day feel easier to hold.", source: "JomLuah companion" },
  { text: "You do not have to solve the whole day before you can rest.", source: "JomLuah companion" },
  { text: "There is room for how you feel today, exactly as it is.", source: "JomLuah companion" },
];

const entries = [
  {
    date: "6 November 2026",
    title: "test",
    excerpt: "harini sedih x2",
    mood: "Sad",
    moodAsset: "mood-sad.png",
    tint: "bg-[#f0e8ff]",
    meta: "Sad day · 4 words",
  },
  {
    date: "6 November 2026",
    title: "Harini sedih",
    excerpt: "harini saya sedih sebab harini x sihat",
    mood: "Happy",
    moodAsset: "doodle-sun-happy.png",
    tint: "bg-[#fff3c9]",
    meta: "Happy day · 9 words",
    photo: true,
  },
  {
    date: "5 November 2026",
    title: "A softer start",
    excerpt: "The morning felt less rushed than usual. I made tea and let the day arrive slowly.",
    mood: "Good",
    moodAsset: "doodle-encouraging.png",
    tint: "bg-[#e1f5e8]",
    meta: "Good day · 18 words",
  },
];

export default function RecentEntriesPreview() {
  const [quoteIndex] = useState(() => Math.floor(Date.now() / 86_400_000) % quotes.length);

  const quote = quotes[quoteIndex];

  return (
    <main className="min-h-screen bg-[#edf1fa] px-4 py-6 font-sans text-[#202548] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/journal-redesign" className="inline-flex items-center gap-2 text-sm font-semibold text-[#5f5de8] hover:text-[#4542c8]">
            <ArrowLeft size={17} weight="bold" /> Back to preview
          </Link>
          <span className="rounded-full border border-[#d8dcf0] bg-white/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7b84a7]">Mobile Journal concept</span>
        </div>

        <section className="rounded-[28px] bg-[#5f5de8] p-5 text-white shadow-[0_16px_0_rgba(95,93,232,0.08)] sm:p-8">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">Your daily pause</p>
              <h1 className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">A little room for how today feels</h1>
              <p className="mt-4 max-w-lg text-sm leading-6 text-white/75">One gentle thought to carry into your next page.</p>
            </div>
            <div className="hidden rounded-[22px] border border-white/20 bg-white/10 p-3 sm:block">
              <Image src="/assets/companions/doodle-sun-happy.png" alt="" width={92} height={92} className="object-contain" priority />
            </div>
          </div>

          <div className="mt-7 rounded-[24px] bg-[#e9e8ff] p-5 text-[#30335f] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7775b9]">Today&apos;s mood buddy says</p>
                <p className="mt-4 max-w-2xl text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">“{quote.text}”</p>
                <p className="mt-5 text-xs font-medium text-[#7775b9]">— {quote.source} · quote {quoteIndex + 1} of {quotes.length}</p>
              </div>
              <Image src="/assets/companions/doodle-sun-happy.png" alt="" width={76} height={76} className="shrink-0 object-contain sm:hidden" />
            </div>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="recent-entries-preview">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#858aa3]">Keep the little moments</p>
              <h2 id="recent-entries-preview" className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Recent entries</h2>
            </div>
            <label className="flex w-full items-center gap-2 rounded-full border border-white bg-white px-4 py-3 text-sm text-[#8b91a8] shadow-sm sm:w-72">
              <MagnifyingGlass size={18} />
              <input aria-label="Search entries" placeholder="Search entries" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9ba2b8]" />
            </label>
          </div>

          <div className="mt-5 space-y-4">
            {entries.map((entry) => (
              <article key={entry.title + entry.date} className={`rounded-[26px] border border-white/80 ${entry.tint} p-5 shadow-[0_10px_24px_rgba(54,63,121,0.06)] sm:p-6`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-xs font-medium text-[#7f849b]"><CalendarBlank size={15} /> {entry.date}</p>
                    <h3 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-[#2c3155]">{entry.title}</h3>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68708e]">{entry.excerpt}</p>
                  </div>
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[16px] bg-white/75">
                    <Image src={`/assets/companions/${entry.moodAsset}`} alt={`${entry.mood} mood`} width={42} height={42} className="object-contain" />
                  </div>
                </div>

                {entry.photo && <div className="mt-5 h-20 w-24 overflow-hidden rounded-[14px] border border-white/80 bg-white/60"><div className="grid h-full place-items-center text-[#8b91a8]"><Sparkle size={24} weight="duotone" /></div></div>}

                <div className="mt-5 flex items-center justify-between border-t border-white/70 pt-4 text-xs font-medium text-[#858aa3]">
                  <span className="flex items-center gap-2"><Clock size={15} /> {entry.meta}</span>
                  <button type="button" className="rounded-full p-2 text-[#858aa3] transition-colors hover:bg-white/60 hover:text-[#5f5de8]" aria-label={`Edit ${entry.title}`}><PencilSimple size={17} /></button>
                </div>
              </article>
            ))}
          </div>

          <button type="button" className="mx-auto mt-6 flex items-center gap-2 text-sm font-semibold text-[#5f5de8] hover:text-[#4542c8]">View all entries <ArrowRight size={17} weight="bold" /></button>
        </section>
      </div>
    </main>
  );
}
