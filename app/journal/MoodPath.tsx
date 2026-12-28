"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, ChatCircleDots, MagnifyingGlass, Plus } from "@phosphor-icons/react";

import LoadFailed from "../components/LoadFailed";

export type PathMood = "Happy" | "Good" | "Okay" | "Sad";
export type PathEntry = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; images: string[] };

const LEVELS: PathMood[] = ["Happy", "Good", "Okay", "Sad"];
const FACES: Record<PathMood, string> = {
  Happy: "/assets/moods/mood-happy.svg",
  Good: "/assets/moods/mood-good.svg",
  Okay: "/assets/moods/mood-neutral.svg",
  Sad: "/assets/moods/mood-sad.svg",
};
const STEP = 104, EDGE = 82;
// Phones get gentler hills, so the selected day shows without much scrolling.
const WIDE = { top: 96, drop: 76, height: 392 };
const NARROW = { top: 92, drop: 46, height: 290 };
const PHONE = "(max-width: 640px)";
const watchPhone = (change: () => void) => { const media = window.matchMedia(PHONE); media.addEventListener("change", change); return () => media.removeEventListener("change", change); };

// A day is counted in Malaysia time (UTC+8 all year), so the path matches the student's calendar.
export const dayKey = (timestamp: number) => Math.floor((timestamp + 8 * 3600000) / 86400000);
export const dayNoon = (day: number) => day * 86400000 + 4 * 3600000;
export const monthKey = (day: number) => { const d = new Date(day * 86400000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const monthStart = (month: number) => Date.UTC(Math.floor(month / 12), month % 12, 1) / 86400000;

const format = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", ...options }); return (timestamp: number) => f.format(timestamp); };
const monthName = format({ month: "long", year: "numeric" });
const longDate = format({ weekday: "long", day: "numeric", month: "long" });
const shortDate = format({ day: "numeric", month: "short", year: "numeric" });
const clock = format({ hour: "numeric", minute: "2-digit" });

const moodOf = (mood: string): PathMood => (LEVELS as string[]).includes(mood) ? (mood as PathMood) : "Okay";
const Face = ({ mood, size }: { mood: string; size: number }) => <Image src={FACES[moodOf(mood)]} alt="" width={size} height={size} className="mp-face" draggable={false} />;
const words = (entry: PathEntry) => entry.excerpt || "Nothing written yet.";

type Props = {
  entries: PathEntry[];
  /** Moods saved without a diary, one for each such day. */
  moodOnly: { timestamp: number; mood: string }[];
  today: number;
  loading: boolean;
  loadFailed: boolean;
  /** The diaries loaded and there are none yet. */
  isFirstDiary: boolean;
  month: number;
  picked: number | null;
  freshId: string | null;
  search: string;
  onSearch: (value: string) => void;
  onMonth: (month: number) => void;
  onPick: (day: number) => void;
  onOpen: (entry: PathEntry) => void;
  onChat: (entry: PathEntry) => void;
  onWrite: (day: number, mood?: string) => void;
};

export default function MoodPath({ entries, moodOnly, today, loading, loadFailed, isFirstDiary, month, picked, freshId, search, onSearch, onMonth, onPick, onOpen, onChat, onWrite }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);
  const { top: TOP, drop: DROP, height: HEIGHT } = phone ? NARROW : WIDE;
  const currentDay = dayKey(today);
  const currentMonth = monthKey(currentDay);
  const first = monthStart(month);
  const count = Math.max(0, Math.min(monthStart(month + 1) - 1, currentDay) - first + 1);

  const byDay = new Map<number, PathEntry[]>();
  for (const entry of entries) {
    const key = dayKey(entry.timestamp);
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  }
  const moodDays = new Map(moodOnly.map((item) => [dayKey(item.timestamp), item.mood]));
  const days = Array.from({ length: count }, (_, i) => ({ day: first + i, list: byDay.get(first + i) ?? [], mood: moodDays.get(first + i) }));
  const latest = [...days].reverse().find((d) => d.list.length || d.mood)?.day;
  const fallback = month === currentMonth ? currentDay : latest ?? first;
  const selected = picked !== null && monthKey(picked) === month ? picked : fallback;
  const list = byDay.get(selected) ?? [];

  // Days without an entry sit on the line between the days around them.
  const known = days.map((d) => { const mood = d.list[0]?.mood ?? d.mood; return mood ? LEVELS.indexOf(moodOf(mood)) : null; });
  const points = known.map((level, i) => {
    let value = level;
    if (value === null) {
      let a = i, b = i;
      while (a >= 0 && known[a] === null) a--;
      while (b < known.length && known[b] === null) b++;
      const left = known[a] ?? known[b] ?? 1.5, right = known[b] ?? known[a] ?? 1.5;
      value = left + (right - left) * ((i - a) / Math.max(1, b - a));
    }
    return [i * STEP + EDGE, TOP + value * DROP] as const;
  });
  const width = Math.max(count * STEP + 60, 320);
  const bends = points.slice(1).map(([x, y], i) => `C${points[i][0] + STEP / 2} ${points[i][1]} ${x - STEP / 2} ${y} ${x} ${y}`).join("");
  const start = points[0] ?? [EDGE, TOP + 1.5 * DROP];
  const end = points[points.length - 1] ?? start;
  const trail = `M${start[0]} ${start[1]}${bends}`;
  const hill = `M-10 ${start[1]}L${start[0]} ${start[1]}${bends}L${width + 4000} ${end[1]}V${HEIGHT}H-10z`;
  const far = `M-10 ${HEIGHT}V150${Array.from({ length: Math.ceil((width + 2000) / 300) }, (_, i) => `Q${i * 300 + 150} ${i % 2 ? 210 : 70} ${i * 300 + 300} ${i % 3 ? 150 : 175}`).join("")}V${HEIGHT}z`;

  const centre = (day: number, behavior: ScrollBehavior) => {
    const view = box.current;
    if (view) view.scrollTo({ left: (day - first) * STEP + EDGE - view.clientWidth / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : behavior });
  };
  const query = search.trim().toLowerCase();
  useLayoutEffect(() => { centre(selected, "auto"); }, [month, loading, Boolean(query)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { centre(selected, "smooth"); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const only = list.length ? undefined : moodDays.get(selected);
  const stops = days.filter((d) => d.list.length || d.mood || d.day === currentDay).map((d) => d.day);
  const earlier = [...stops].reverse().find((day) => day < selected);
  const later = stops.find((day) => day > selected);
  const found = query ? entries.filter((entry) => `${entry.title} ${entry.excerpt} ${entry.tags.join(" ")}`.toLowerCase().includes(query)) : [];

  return (
    <div data-guide="entries" className="mp">
      <header className="mp-head">
        <h2 id="recent-entries" className="mp-month">{monthName(dayNoon(first))}</h2>
        <div data-guide="months" className="mp-arrows">
          <button type="button" aria-label="Previous month" title="Previous month" onClick={() => onMonth(month - 1)}><ArrowLeft size={20} weight="bold" /></button>
          <button type="button" aria-label="Next month" title="Next month" disabled={month >= currentMonth} onClick={() => onMonth(month + 1)}><ArrowRight size={20} weight="bold" /></button>
        </div>
        <label data-guide="entry-search" className="mp-search"><MagnifyingGlass size={17} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search entries" aria-label="Search entries" /></label>
      </header>

      {loading ? <div className="mp-loading" role="status">Opening your journal…</div> : loadFailed ? <LoadFailed what="diaries" /> : query ? (
        <div className="mp-found">
          <h3>{found.length} {found.length === 1 ? "entry" : "entries"} found</h3>
          <div>
            {found.slice(0, 40).map((entry) => (
              <button key={entry.id} type="button" onClick={() => onOpen(entry)}><Face mood={entry.mood} size={52} /><b>{entry.title}</b><small>{shortDate(entry.timestamp)}</small></button>
            ))}
          </div>
          {found.length > 40 && <p>Showing the 40 newest. Add another word to narrow it down.</p>}
        </div>
      ) : (
        <>
          <div data-guide="mood-line" className="mp-land">
            <ul className="mp-levels" aria-hidden="true">{LEVELS.map((mood, i) => <li key={mood} style={{ top: TOP + i * DROP - 13 }}>{mood}</li>)}</ul>
            <div className="mp-scape" ref={box} tabIndex={0} role="group" aria-label="Your month as a path. Scroll sideways to see more days.">
              <div style={{ width, height: HEIGHT }} key={month}>
                <svg width="100%" height={HEIGHT} aria-hidden="true">
                  <path d={far} className="mp-far" />
                  {count > 0 && <><path d={hill} className="mp-hill" /><path d={trail} className="mp-trail" pathLength={1} /></>}
                </svg>
                {days.map(({ day, list: inDay, mood }, i) => {
                  const entry = inDay[0];
                  const isToday = day === currentDay;
                  return (
                    <button key={day} type="button" className={`mp-day ${!entry && mood ? "mp-only" : ""} ${isToday ? "mp-today" : ""} ${inDay.some((e) => e.id === freshId) ? "mp-land-in" : ""}`} style={{ left: points[i][0], top: points[i][1], "--i": i } as CSSProperties} data-guide={isToday && !entry && !mood ? "diary-add" : undefined} aria-pressed={day === selected} aria-label={`${longDate(dayNoon(day))}, ${inDay.length ? inDay.map((e) => e.mood).join(" and ") : mood ? `${mood}, mood only` : "no entry"}`} onClick={() => { onPick(day); if (!entry && !mood && (isToday || day === selected)) onWrite(day); }}>
                      {entry || mood ? <Face mood={entry?.mood ?? mood!} size={76} /> : isToday || day === selected ? <span className="mp-flag"><Plus size={22} weight="bold" /></span> : <i />}
                      <small>{isToday ? `Today, ${day - first + 1}` : day - first + 1}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="mp-stop" aria-label="Selected day">
            <button type="button" className="mp-step" aria-label="Earlier entry" title="Earlier entry" disabled={earlier === undefined} onClick={() => earlier !== undefined && onPick(earlier)}><ArrowLeft size={22} weight="bold" /></button>
            <div data-guide={list.length ? "day-card" : undefined} className={list.length || only || !count || isFirstDiary ? "mp-card" : "mp-blank"} key={selected} aria-live="polite">
              {list.length ? <>{list.map((entry) => (
                <article key={entry.id}>
                  <Face mood={entry.mood} size={104} />
                  <div className="mp-text">
                    <p className="mp-date">{longDate(entry.timestamp)}, {clock(entry.timestamp)}</p>
                    <h3>{entry.title}</h3>
                    <p className="mp-excerpt">{words(entry)}</p>
                    {entry.tags.length > 0 && <p className="mp-tags">{entry.tags.map((tag) => <span key={tag}>{tag}</span>)}</p>}
                    {entry.images.length > 0 && <div className="mp-photos" aria-label={`${entry.images.length} photo${entry.images.length === 1 ? "" : "s"} attached`}>{entry.images.slice(0, 4).map((src, i) => <Image key={i} src={src} alt={`Photo ${i + 1} attached to ${entry.title}`} width={80} height={64} unoptimized />)}</div>}
                  </div>
                  <div className="mp-actions">
                    <button type="button" data-guide="entry-open" aria-label={`Open ${entry.title}`} onClick={() => onOpen(entry)}>Open</button>
                    <button type="button" onClick={() => onChat(entry)}><ChatCircleDots size={18} weight="duotone" />Chat about this</button>
                  </div>
                </article>
              ))}
                <div className="mp-more"><button type="button" data-guide={selected === currentDay ? "diary-add" : undefined} onClick={() => onWrite(selected)}><Plus size={16} weight="bold" />Write another</button></div>
              </> : only ? (
                <article>
                  <Face mood={only} size={104} />
                  <div className="mp-text">
                    <p className="mp-date">{longDate(dayNoon(selected))}</p>
                    <h3>{only}, mood only</h3>
                    <p className="mp-excerpt">You saved how you felt, but there is no diary for this day yet.</p>
                  </div>
                  <div className="mp-actions">
                    <button type="button" data-guide={selected === currentDay ? "diary-add" : undefined} onClick={() => onWrite(selected, only)}><Plus size={16} weight="bold" />Write a diary</button>
                  </div>
                </article>
              ) : !count ? (
                <p className="mp-empty">This month has not started yet.</p>
              ) : isFirstDiary ? (
                <p className="mp-empty">Tap <b>+</b> to write your first diary</p>
              ) : null}
            </div>
            <button type="button" className="mp-step" aria-label="Later entry" title="Later entry" disabled={later === undefined} onClick={() => later !== undefined && onPick(later)}><ArrowRight size={22} weight="bold" /></button>
          </section>
        </>
      )}
    </div>
  );
}
