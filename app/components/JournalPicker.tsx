"use client";

import { BookOpen, MagnifyingGlass, X } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { journalNote, type AttachedJournal, type JournalReference } from "../lib/attachedJournals";
import { neon } from "../lib/neonClient";
import JournalPeek from "./JournalPeek";

const moodImages: Record<string, string> = {
  Happy: "/assets/moods/mood-happy.svg",
  Good: "/assets/moods/mood-good.svg",
  Okay: "/assets/moods/mood-neutral.svg",
  Sad: "/assets/moods/mood-sad.svg",
};

export const journalMoodImage = (mood: string) => moodImages[mood] ?? moodImages.Okay;
export const journalDate = (timestamp: string) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(timestamp));

/** The attached entry, shown above the composer and inside a sent message. */
export function JournalCard({ journal, userId, onRemove }: { journal: JournalReference; userId?: string; onRemove?: () => void }) {
  const [peeking, setPeeking] = useState(false);

  return (
    <div className="flex w-full items-center gap-3 rounded-2xl border border-[#dcd9ee] bg-[#faf9ff] py-2.5 pl-3 pr-2 text-left text-[#1d2030]">
      <button type="button" onClick={() => setPeeking(true)} disabled={!userId} aria-haspopup="dialog" data-guide={userId ? "read-entry" : undefined} aria-label={`Read your journal entry: ${journal.title}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left hover:opacity-80">
        <Image src={journalMoodImage(journal.mood)} alt="" width={36} height={33} className="h-[33px] w-9 shrink-0 object-contain" />
        <span className="min-w-0 flex-1 pr-2">
          <span className="block truncate text-[15px] font-semibold">{journal.title}</span>
          <span className="block truncate text-[13px] text-[#5d5f72]">From your journal, {journalDate(journal.timestamp)}</span>
          {userId && <span className="block text-[13px] font-semibold text-[#5148cf]">Tap to read</span>}
        </span>
      </button>
      {peeking && userId && <JournalPeek userId={userId} journal={journal} onClose={() => setPeeking(false)} />}
      {onRemove && <button type="button" onClick={onRemove} aria-label="Remove journal entry" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#5d5f72] hover:bg-[#ecebf5]"><X size={16} weight="bold" /></button>}
    </div>
  );
}

export default function JournalPicker({ userId, onPick, onClose }: { userId: string; onPick: (journal: JournalReference) => void; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<AttachedJournal[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    dialogRef.current?.showModal();
    let active = true;
    const load = async () => {
      const { data, error } = await neon.from("journal_entries")
        .select("id, title, mood, excerpt, timestamp")
        .eq("user_id", userId).order("timestamp", { ascending: false }).limit(200);
      if (!active) return;
      if (error) {
        console.error("Could not load journal entries for chat:", error);
        setFailed(true);
      } else setEntries((data ?? []) as AttachedJournal[]);
    };
    void load();
    return () => { active = false; };
  }, [userId]);

  const term = search.trim().toLowerCase();
  const shown = (entries ?? []).filter((entry) => `${entry.title} ${entry.excerpt ?? ""} ${entry.mood} ${journalDate(entry.timestamp)}`.toLowerCase().includes(term));
  const notice = "px-3 py-8 text-center text-[15px] leading-relaxed text-[#5d5f72]";

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      aria-labelledby="journal-picker-title"
      className="mx-auto mb-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white p-0 text-[#1d2030] shadow-[0_24px_64px_rgba(39,41,54,0.24)] backdrop:bg-black/35 sm:my-auto sm:max-w-[560px] sm:rounded-[28px]"
    >
      <div className="flex h-[min(620px,82dvh)] flex-col p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5">
        <div className="flex items-start justify-between gap-3 pl-1">
          <div>
            <h2 id="journal-picker-title" className="text-xl font-semibold tracking-[-0.02em]">Talk about a journal entry</h2>
            <p className="mt-1 text-[15px] leading-snug text-[#5d5f72]">Proxima will read the entry you choose and continue from there.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#5d5f72] hover:bg-[#f3f2fe]"><X size={19} weight="bold" /></button>
        </div>
        <label className="mt-4 flex items-center gap-3 rounded-2xl border border-[#dcd9ee] px-4 text-[#5d5f72] focus-within:border-[#635bdf]">
          <MagnifyingGlass size={20} aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your journal" aria-label="Search your journal" className="min-w-0 flex-1 bg-transparent py-3 text-base text-[#1d2030] outline-none placeholder:text-[#5d5f72]" />
        </label>
        <div data-guide="picker-list" className="scrollbar-thin -mx-2 mt-2 min-h-0 flex-1 overflow-y-auto px-2">
          {failed ? <p role="alert" className={notice}>Your journal could not be opened. Check your connection and try again.</p>
            : !entries ? <p role="status" className={notice}>Opening your journal…</p>
            : entries.length === 0 ? <p className={notice}>You have no journal entries yet. Write one in Journal, then come back to talk about it.</p>
            : shown.length === 0 ? <p className={notice}>No entries match your search.</p>
            : shown.map((entry) => (
              <button key={entry.id} type="button" onClick={() => onPick({ id: entry.id, title: entry.title, mood: entry.mood, timestamp: entry.timestamp })} className="flex w-full items-start gap-3.5 rounded-2xl px-3 py-3.5 text-left transition-colors hover:bg-[#f3f2fe]">
                <Image src={journalMoodImage(entry.mood)} alt={entry.mood} width={40} height={37} className="mt-0.5 h-[37px] w-10 shrink-0 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">{entry.title}</span>
                  <span className="block text-[13px] text-[#5d5f72]">{journalDate(entry.timestamp)}</span>
                  <span className="mt-1 line-clamp-2 text-[15px] leading-snug text-[#45475a]">{journalNote(entry) || "Only a mood was saved."}</span>
                </span>
              </button>
            ))}
        </div>
      </div>
    </dialog>
  );
}

export function JournalButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label="Talk about a journal entry" title="Talk about a journal entry" className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#5148cf] transition-colors hover:bg-[#f3f2fe] disabled:opacity-50">
      <BookOpen size={21} weight="duotone" />
      <span className="hidden sm:inline">Journal</span>
    </button>
  );
}
