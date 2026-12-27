"use client";

import { X } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { journalNote, type JournalReference } from "../lib/attachedJournals";
import { decryptJournalImages } from "../lib/chatEncryption";
import { neon } from "../lib/neonClient";
import { journalDate, journalMoodImage } from "./JournalPicker";

type Entry = { title: string; mood: string; excerpt: string | null; timestamp: string; tags: string[] | null; images: string[] | null };

/** The whole diary entry behind a card in the chat, so it can be read again without leaving. */
export default function JournalPeek({ userId, journal, onClose }: { userId: string; journal: JournalReference; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    dialogRef.current?.showModal();
    let active = true;
    const load = async () => {
      const { data, error } = await neon.from("journal_entries").select("title, mood, excerpt, timestamp, tags, images").eq("user_id", userId).eq("id", journal.id);
      if (!active) return;
      const found = (data as Entry[] | null)?.[0];
      if (error || !found) {
        if (error) console.error("Could not open the journal entry:", error);
        setProblem(error ? "This entry could not be opened. Please try again later." : "This entry is no longer in your journal.");
        return;
      }
      setEntry(found);
      try {
        const opened = await decryptJournalImages(userId, found.images ?? []);
        if (active) setPhotos(opened);
      } catch (failure) {
        console.error("Could not open the journal photos:", failure);
      }
    };
    void load();
    return () => { active = false; };
  }, [userId, journal.id]);

  const shown = entry ?? journal;
  const note = entry ? journalNote(entry) : "";

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      aria-labelledby="journal-peek-title"
      className="m-auto max-h-[85dvh] w-[min(560px,calc(100vw-24px))] overflow-hidden rounded-3xl bg-white p-0 text-left text-[#1d2030] backdrop:bg-black/40"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex items-center gap-3 border-b border-[#eceafa] bg-[#faf9ff] px-5 py-4">
          <Image src={journalMoodImage(shown.mood)} alt="" width={48} height={48} className="h-12 w-12 shrink-0 object-contain" />
          <div className="min-w-0 flex-1">
            <h2 id="journal-peek-title" className="break-words text-[18px] font-bold leading-snug">{shown.title}</h2>
            <p className="text-[13px] text-[#5d5f72]">{journalDate(shown.timestamp)}, feeling {shown.mood}</p>
          </div>
          <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#5d5f72] hover:bg-[#ecebf5]"><X size={18} weight="bold" /></button>
        </header>
        <div data-guide="peek-body" className="scrollbar-thin min-h-0 overflow-y-auto px-5 py-4">
          {!entry && <p role="status" className="text-[15px] text-[#5d5f72]">{problem || "Opening your entry…"}</p>}
          {entry && <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed">{note || "Only a mood was saved, with no words."}</p>}
          {!!entry?.tags?.length && <ul className="mt-4 flex flex-wrap gap-1.5">{entry.tags.map((tag) => <li key={tag} className="rounded-full bg-[#ecebfb] px-3 py-1 text-[13px] font-semibold text-[#5148cf]">{tag}</li>)}</ul>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photos.length > 0 && <div className="mt-4 grid grid-cols-2 gap-2">{photos.map((photo, index) => <img key={index} src={photo} alt={`Photo ${index + 1}`} className="w-full rounded-2xl object-cover" />)}</div>}
        </div>
      </div>
    </dialog>
  );
}
