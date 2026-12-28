"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChatCircleDots } from "@phosphor-icons/react";
import { journalNote, type AttachedJournal, type JournalReference } from "../lib/attachedJournals";
import { citationDate, findCitedEntry, type JournalCitation } from "../lib/journalCitations";
import { neon } from "../lib/neonClient";
import { journalDate, journalMoodImage } from "./JournalPicker";

const LONG = 170;

/** The diary entries a reply was based on, in the student's own words. */
export default function JournalSources({ userId, sources, onTalk, latest }: { userId: string; sources: JournalCitation[]; onTalk: (journal: JournalReference) => void; latest?: boolean }) {
  const [entries, setEntries] = useState<AttachedJournal[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<number[]>([]);
  const titles = JSON.stringify([...new Set(sources.map((source) => source.title))]);

  useEffect(() => {
    let active = true;
    void neon.from("journal_entries").select("id, title, mood, excerpt, timestamp").eq("user_id", userId).in("title", JSON.parse(titles) as string[])
      .then(({ data, error }) => {
        if (!active) return;
        if (error) console.error("Could not load the quoted journal entries:", error);
        setFailed(Boolean(error));
        setEntries((data ?? []) as AttachedJournal[]);
      });
    return () => { active = false; };
  }, [userId, titles]);

  return (
    <section data-guide={latest ? "sources" : undefined} aria-label="From your journal" className="mt-3 w-full max-w-[560px]">
      <h4 className="mb-1.5 text-[14px] font-semibold text-[#5d5f72]">From your journal</h4>
      <ol className="grid gap-2">
        {sources.map((source, index) => {
          const entry = findCitedEntry(source, entries ?? []);
          const note = entry ? journalNote(entry) : "";
          const long = note.length > LONG;
          const whole = open.includes(index);
          return (
            <li key={`${source.title}|${source.day}`} className="rounded-2xl border border-[#dcd9ee] bg-[#faf9ff] p-3.5 text-[#1d2030]">
              <div className="flex items-center gap-3">
                {entry ? <Image src={journalMoodImage(entry.mood)} alt="" width={40} height={36} className="h-9 w-10 shrink-0 object-contain" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold leading-snug">{source.title}</p>
                  <p className="text-[13px] text-[#5d5f72]">{entry ? `${journalDate(entry.timestamp)}, feeling ${entry.mood}` : citationDate(`${source.day}T12:00:00`)}</p>
                </div>
                <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-[#635bdf] px-1.5 text-[13px] font-semibold text-white"><span className="sr-only">Source </span>{index + 1}</span>
              </div>
              {entry && <blockquote className="mt-2.5 whitespace-pre-line text-[15px] leading-relaxed">{note ? <>“{long && !whole ? `${note.slice(0, LONG).trimEnd()}…` : note}”</> : "Only a mood was saved, with no words."}</blockquote>}
              {entries && !entry && <p className="mt-2 text-[14px] text-[#5d5f72]">{failed ? "This entry could not be opened. Please try again later." : "This entry is no longer in your journal, or its title has changed."}</p>}
              {entry && (
                <div className="-mb-1.5 -ml-2 mt-1 flex flex-wrap text-[14px] font-semibold text-[#5148cf]">
                  {long && <button type="button" aria-expanded={whole} onClick={() => setOpen((current) => whole ? current.filter((item) => item !== index) : [...current, index])} className="min-h-10 rounded-xl px-2 hover:bg-[#ecebfb]">{whole ? "Show less" : "Read all"}</button>}
                  <button type="button" data-guide={latest ? "source-talk" : undefined} onClick={() => onTalk({ id: entry.id, title: entry.title, mood: entry.mood, timestamp: entry.timestamp })} className="flex min-h-10 items-center gap-1.5 rounded-xl px-2 hover:bg-[#ecebfb]"><ChatCircleDots size={17} weight="duotone" aria-hidden="true" />Talk about this entry</button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
