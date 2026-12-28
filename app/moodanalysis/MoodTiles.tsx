"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Lightbulb, X } from "@phosphor-icons/react";
import { backupFact, factSlot } from "../lib/funFact";
import { findPatterns, MIN_ENTRIES, weekLabel, weekLine, withinWeeks, type Finding, type MoodEntry } from "../lib/moodFindings";

type WeekDay = { name: string; dateStr: string; day: string };
type Props<E extends MoodEntry> = {
  entries: E[];
  /** Days with a saved mood and no diary. */
  moodOnly: E[];
  loading: boolean;
  now: number;
  dateLabel: string;
  week: WeekDay[];
  todayStr: string;
  dateOf: (timestamp: number) => string;
  stats: { days: number; streak: number; words: number };
  onWriteToday: () => void;
  onWriteDay: (day: string) => void;
  onOpenEntry: (entry: E) => void;
};

const FACES: Record<string, string> = { Happy: "happy", Good: "good", Okay: "neutral", Sad: "sad" };
const FILL_HEIGHT: Record<string, string> = { Happy: "100%", Good: "78%", Okay: "56%", Sad: "42%" };

// Each feeling tag in the diary pop-up has its own picture and its own verb.
const TAGS: Record<string, { art: string; doing: string }> = {
  Grateful: { art: "tag-grateful", doing: "Giving thanks" },
  Excited: { art: "tag-excited", doing: "Celebrating" },
  Tired: { art: "tag-tired", doing: "Running low" },
  Hopeful: { art: "tag-hopeful", doing: "Growing hope" },
  Peaceful: { art: "tag-peaceful", doing: "Slowing down" },
};
const COMMON: Record<string, string> = { Happy: "Mostly happy", Good: "Mostly good", Okay: "Mostly okay", Sad: "Carrying a lot lately" };
const TIMES = { morning: "Lighter in the mornings", afternoon: "Lighter in the afternoons", evening: "Lighter in the evenings", night: "Lighter late at night" };

const Art = ({ name, sizes = "200px" }: { name: string; sizes?: string }) => (
  <Image className="mq-art" src={`/assets/mood-tiles/${name}.webp`} alt="" width={480} height={480} sizes={sizes} />
);
const Face = ({ mood }: { mood: string }) => <Image src={`/assets/moods/mood-${FACES[mood] ?? "neutral"}.svg`} alt="" width={60} height={60} />;
const lightCount = (found: Finding) => `${found.light} of ${found.entries.length} felt Happy or Good`;
const heavyCount = (found: Finding) => `${found.entries.length - found.light} of ${found.entries.length} felt Okay or Sad`;
const entryDate = (timestamp: number) =>
  new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true }).format(timestamp);

export default function MoodTiles<E extends MoodEntry>({ entries, moodOnly, loading, now, dateLabel, week, todayStr, dateOf, stats, onWriteToday, onWriteDay, onOpenEntry }: Props<E>) {
  const [weeks, setWeeks] = useState(12);
  const [behind, setBehind] = useState<{ title: string; entries: E[] } | null>(null);
  // A day with no diary only says so; writing starts from its own button.
  const [quiet, setQuiet] = useState("");
  const [fact, setFact] = useState("");
  useEffect(() => {
    let gone = false;
    fetch("/api/wellbeing/fun-fact")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("No fact"))))
      .then((body) => { if (!gone) setFact(body.fact || backupFact(factSlot())); })
      .catch(() => { if (!gone) setFact(backupFact(factSlot())); });
    return () => { gone = true; };
  }, []);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const days = useMemo(() => [...entries, ...moodOnly], [entries, moodOnly]);
  const recent = useMemo(() => withinWeeks(days, weeks, now), [days, weeks, now]);
  const isMoodOnly = (entry: E) => "moodOnly" in entry;
  const found = useMemo(() => findPatterns(recent), [recent]);
  const weekEntries = week.map((day) => ({ ...day, entry: days.find((entry) => dateOf(entry.timestamp) === day.dateStr) }));
  const empty = weekEntries.find(({ dateStr, entry }) => dateStr === quiet && (!entry || "moodOnly" in entry));
  const written = weekEntries.flatMap(({ entry }) => (entry ? [entry] : []));

  useEffect(() => {
    if (behind) dialogRef.current?.showModal();
  }, [behind]);

  const close = () => dialogRef.current?.close();

  /** A tile that opens the diaries behind it, or says what it is still waiting for. */
  const finding = (area: string, art: string, title: string, detail: string, list: E[] | undefined, spot?: { "data-guide": string }) =>
    list ? (
      <button type="button" {...spot} className={`mq-tile mq-${area}`} onClick={() => setBehind({ title, entries: list })}>
        <b>{title}</b><span>{detail}</span><Art name={art} />
      </button>
    ) : (
      <div className={`mq-tile mq-${area}`}><b>{title}</b><span>{detail}</span><Art name={art} /></div>
    );

  const { common, lift, weigh, day, time } = found;
  const doing = (tag: string) => TAGS[tag]?.doing ?? tag;

  return (
    <div className="mq">
      <header className="mq-head">
        <div>
          <p>{dateLabel || "Your week"}</p>
          <h1>How you&apos;ve been feeling.</h1>
        </div>
        <div className="mq-tools">
          <button type="button" data-guide="mood-write" className="mq-write" onClick={onWriteToday}>Write today <ArrowRight weight="bold" size={16} /></button>
        </div>
      </header>

      <p className="mq-fact"><Lightbulb weight="fill" size={22} aria-hidden="true" /><span><b>Did you know?</b> {fact || "Finding a fact for you..."}</span></p>

      <div className="mq-grid" aria-busy={loading}>
        {common
          ? finding(`big mq-${FACES[common.key] ?? "neutral"}`, `mood-${common.key.toLowerCase()}`, COMMON[common.key] ?? common.key, `${common.entries.length} of ${recent.length} ${moodOnly.length ? "days" : "diaries"}`, common.entries, { "data-guide": "mood-common" })
          : finding("big mq-neutral", "mood-okay", loading ? "Gathering your diaries" : recent.length ? "A bit of everything" : "Your first diary starts here", recent.length ? `No mood stands out in ${recent.length} ${moodOnly.length ? (recent.length === 1 ? "day" : "days") : recent.length === 1 ? "diary" : "diaries"}` : loading ? "" : "One honest line is enough", undefined)}

        <section data-guide="week-bars" className="mq-tile mq-week">
          <div className="mq-week-head"><b>Your week</b><span>{loading ? "Gathering your week" : weekLine(written.map((entry) => entry.mood))}</span></div>
          <div className="mq-tubes">
            {weekEntries.map(({ name, day: date, dateStr, entry }) => (
              <button
                key={dateStr}
                type="button"
                className={entry && isMoodOnly(entry) ? "mq-only" : undefined}
                disabled={!entry && dateStr > todayStr}
                aria-label={`${name} ${date}: ${entry ? `${weekLabel(entry.mood)}, ${entry.mood}. ${isMoodOnly(entry) ? "Mood only, write a diary" : "Read it"}` : dateStr > todayStr ? "not here yet" : "no diary"}`}
                aria-current={dateStr === todayStr ? "date" : undefined}
                aria-expanded={entry ? undefined : empty?.dateStr === dateStr}
                onClick={() => { if (entry && !isMoodOnly(entry)) onOpenEntry(entry); else setQuiet(quiet === dateStr ? "" : dateStr); }}
              >
                <span className="mq-tube">
                  {entry && <i className={`mq-${FACES[entry.mood] ?? "neutral"}`} style={{ height: FILL_HEIGHT[entry.mood] ?? "56%" }}><Face mood={entry.mood} /></i>}
                </span>
                {name}
                <small>{entry ? weekLabel(entry.mood) : ""}</small>
              </button>
            ))}
          </div>
          {empty && (
            <p className="mq-quiet" role="status" ref={(line) => line?.scrollIntoView({ block: "nearest" })}>
              No diary on {empty.name} {empty.day}.
              <button type="button" onClick={() => onWriteDay(empty.day)}>Write one <ArrowRight weight="bold" size={14} /></button>
            </p>
          )}
        </section>

        <section data-guide="mood-patterns" className="mq-patterns" aria-label="Your patterns">
          <header>
            <h2>Your patterns</h2>
            <div data-guide="mood-period" className="mq-period" role="group" aria-label="Period">
            {[4, 12].map((value) => <button key={value} type="button" aria-pressed={weeks === value} onClick={() => setWeeks(value)}>{value} weeks</button>)}
          </div>
          </header>
          <div>
        {lift
          ? finding("lift", TAGS[lift.key]?.art ?? "lift", `${doing(lift.key)} lifts you up`, `${lift.key}: ${lightCount(lift)}`, lift.entries, { "data-guide": "mood-pattern" })
          : finding("lift", "lift", "What lifts you up?", "Add tags to your diaries to find out", undefined)}
        {day
          ? finding("day", "day", `${day.key} is your day`, lightCount(day), day.entries, { "data-guide": "mood-pattern" })
          : finding("day", "day", "Your best day", "It shows here after a few more diaries", undefined)}
        {weigh
          ? finding("weigh", TAGS[weigh.key]?.art ?? "heavy", `${doing(weigh.key)} weighs on you`, `${weigh.key}: ${heavyCount(weigh)}`, weigh.entries)
          : recent.length < MIN_ENTRIES
            ? finding("weigh", "heavy", "What weighs on you?", "It shows here after a few more diaries", undefined)
            : finding("weigh", "heavy", "Nothing weighs on you often", "No tag stands out on quieter days", undefined)}
        {time
          ? finding("time", `time-${time.key}`, TIMES[time.key as keyof typeof TIMES], lightCount(time), time.entries)
          : finding("time", "time-morning", "Your best time", "It shows here after a few more diaries", undefined)}
          </div>
        </section>

        <Link href="/journal" className="mq-tile mq-reflect">
          <small>A small reflection</small>
          <b>{written.length ? "You kept showing up, even on the quieter days." : "Your first honest line is enough for today."}</b>
          <span>Open your journal <ArrowRight weight="bold" size={16} /></span>
          <Art name="reflect" />
        </Link>

        <section data-guide="mood-stats" className="mq-tile mq-stats" aria-label="This year">
          <h2>Your year so far</h2>
          {[
            { art: "books", value: stats.days, label: "Journalled days" },
            { art: "streak", value: `${stats.streak} ${stats.streak === 1 ? "day" : "days"}`, label: "Longest streak" },
            { art: "write", value: stats.words > 999 ? `${(stats.words / 1000).toFixed(1)}k` : stats.words, label: "Words written" },
          ].map(({ art, value, label }) => (
            <div key={label}><Art name={art} sizes="84px" /><b>{value}</b><span>{label}</span></div>
          ))}
        </section>
      </div>
      <p className="mq-note">This comes from your own diaries, not a score or a diagnosis.</p>

      <dialog ref={dialogRef} className="mq-dialog" aria-labelledby="mood-behind-title" onClose={() => setBehind(null)} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        {behind && (
          <div>
            <header><h2 id="mood-behind-title">{behind.title}</h2><button type="button" onClick={close} aria-label="Close diaries"><X weight="bold" size={18} /></button></header>
            {behind.entries.map((entry) => (
              <button key={entry.id} type="button" data-guide="mood-entry" className="mq-entry" onClick={() => { close(); if (isMoodOnly(entry)) onWriteDay(dateOf(entry.timestamp).slice(-2)); else onOpenEntry(entry); }}>
                <Face mood={entry.mood} />
                <span><small>{entryDate(entry.timestamp)}</small><b>{entry.title}</b><em>{entry.excerpt}</em></span>
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}
