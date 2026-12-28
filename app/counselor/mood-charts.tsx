"use client";

import { useState } from "react";
import Image from "next/image";
import { dayNumber, longDate, moodLabel, moodLevels, shortDate, type MoodSummary } from "../lib/moodSummary";

export const moodFaces: Record<string, string> = {
  Happy: "/assets/moods/mood-happy.svg",
  Good: "/assets/moods/mood-good.svg",
  Okay: "/assets/moods/mood-neutral.svg",
  Sad: "/assets/moods/mood-sad.svg",
};

/** One point for each day with a check-in. Long silences stay as gaps. */
export function MoodLine({ summary, from }: { summary: MoodSummary; from: string }) {
  const [active, setActive] = useState<number | null>(null);
  const { days, totalDays } = summary;
  const start = dayNumber(from), span = Math.max(1, totalDays - 1);
  const x = (day: string) => totalDays === 1 ? 50 : ((dayNumber(day) - start) / span) * 100;
  const y = (score: number) => 100 - ((score - 1.6) / 3.8) * 100;
  const path = days.map((point, index) => `${index && dayNumber(point.day) - dayNumber(days[index - 1].day) <= 7 ? "L" : "M"}${x(point.day)} ${y(point.average)}`).join("");
  const point = active === null ? null : days[active];
  const middle = new Date((start + Math.round(span / 2)) * 86_400_000).toISOString().slice(0, 10);
  const last = new Date((start + totalDays - 1) * 86_400_000).toISOString().slice(0, 10);

  const nearest = (event: React.PointerEvent<HTMLDivElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - area.left) / area.width) * 100;
    setActive(days.reduce((best, day, index) => Math.abs(x(day.day) - at) < Math.abs(x(days[best].day) - at) ? index : best, 0));
  };

  return <div>
    <div className="flex h-52">
      <div aria-hidden="true" className="relative w-16 shrink-0 text-xs text-[#5b6278]">
        {moodLevels.map((level) => <span key={level.label} className="absolute left-0 flex -translate-y-1/2 items-center gap-1.5" style={{ top: `${y(level.score)}%` }}><Image src={moodFaces[level.label]} alt="" width={18} height={18} />{level.label}</span>)}
      </div>
      <div className="relative min-w-0 flex-1 touch-pan-y" onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setActive(null)}>
        <svg role="img" aria-label={`Average mood for each day. The table under All check-ins lists every value.`} viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          {moodLevels.map((level) => <line key={level.label} x1="0" x2="100" y1={y(level.score)} y2={y(level.score)} stroke="#e9e8f4" vectorEffect="non-scaling-stroke" />)}
          {point && <line x1={x(point.day)} x2={x(point.day)} y1="0" y2="100" stroke="#b9b5ea" vectorEffect="non-scaling-stroke" />}
          <path d={path} fill="none" stroke="#635bdf" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {days.map((day, index) => <span key={day.day} aria-hidden="true" className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#635bdf] ${index === active ? "h-3.5 w-3.5" : days.length > 45 ? "h-2 w-2" : "h-2.5 w-2.5"}`} style={{ left: `${x(day.day)}%`, top: `${y(day.average)}%` }} />)}
        {point && <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-[#e4e2fb] bg-white p-3 text-xs shadow-[0_8px_24px_rgba(30,27,75,0.12)]" style={{ left: `${x(point.day)}%`, transform: `translateX(${-x(point.day)}%)` }}><p className="font-bold text-[#1e1b4b]">{longDate(point.day)}</p>{point.entries.map((entry) => <p key={entry.period} className="mt-1 flex justify-between text-[#5b6278]"><span className="capitalize">{entry.period}</span><span className="font-semibold text-[#1e1b4b]">{moodLabel(entry)}</span></p>)}</div>}
      </div>
    </div>
    <div aria-hidden="true" className="ml-16 mt-2 flex justify-between text-xs text-[#5b6278]"><span>{shortDate(from)}</span>{totalDays > 4 && <span>{shortDate(middle)}</span>}{totalDays > 1 && <span>{shortDate(last)}</span>}</div>
  </div>;
}

export function MoodShares({ summary }: { summary: MoodSummary }) {
  const most = Math.max(...summary.levels.map((level) => level.count), 1);
  return <ul className="space-y-3">{summary.levels.map((level) => <li key={level.label} className="flex items-center gap-3 text-sm">
    <span className="flex w-20 shrink-0 items-center gap-2"><Image src={moodFaces[level.label]} alt="" width={26} height={26} />{level.label}</span>
    <span className="flex min-w-0 flex-1 items-center gap-2"><span className="h-3 rounded-r" style={{ width: level.count ? `${level.count / most * 72}%` : 0, background: level.color }} /><span className="whitespace-nowrap text-[13px] text-[#5b6278]">{level.count} ({Math.round(level.share * 100)}%)</span></span>
  </li>)}</ul>;
}
