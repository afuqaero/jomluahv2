"use client";

import { Check } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { fromMalaysiaInput, toMalaysiaInput } from "../lib/chatJournalDraft";
import { journalMoodImage } from "./JournalPicker";

export type ChatJournalEntry = { mood: string; title: string; text: string; timestamp: number };
export type ChatJournalOffer = {
  key: string;
  status: "drafting" | "ready" | "declined" | "saved";
  mood: string | null;
  title: string;
  /** First-person entry written from the whole chat. Null when there is only one message, or the draft failed. */
  diary: string | null;
  exact: string;
  draftFailed: boolean;
  timestamp: number;
  /** The latest message this entry covers. */
  lastMessageId: string;
  edited: boolean;
};

const MOODS = ["Happy", "Good", "Okay", "Sad"];
const fullDate = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }).format(timestamp);

type Props = { offer: ChatJournalOffer; onEdit: () => void; onSave: (entry: ChatJournalEntry) => Promise<boolean>; onDecline: () => void };

export default function ChatJournalCard(props: Props) {
  const { status } = props.offer;
  if (status === "declined") {
    return <p role="status" className="my-3 rounded-[20px] bg-[#f3f2fe] px-4 py-3.5 text-left text-[15px] text-[#1d2030]">Not saved. You can save this chat any time with <span className="font-semibold">Save to journal</span> at the top.</p>;
  }
  if (status === "drafting") {
    return <p role="status" className="my-3 rounded-[20px] bg-[#f3f2fe] px-4 py-3.5 text-left text-[15px] text-[#1d2030]"><span className="animate-pulse">Writing a diary draft from what you shared…</span></p>;
  }
  if (status === "saved") {
    return (
      <p role="status" className="my-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-[20px] bg-[#f3f2fe] px-4 py-3.5 text-left text-[15px] text-[#1d2030]">
        <Check size={19} weight="bold" className="text-[#635bdf]" />
        <span className="font-semibold">Saved to your journal</span>
        <Link href="/journal" className="font-semibold text-[#5148cf] hover:underline">Open journal</Link>
      </p>
    );
  }
  return <ReadyCard key={props.offer.key} {...props} />;
}

function ReadyCard({ offer, onEdit, onSave, onDecline }: Props) {
  const [mood, setMood] = useState(offer.mood);
  const [title, setTitle] = useState(offer.title);
  const [timestamp, setTimestamp] = useState(offer.timestamp);
  const [version, setVersion] = useState<"diary" | "exact">(offer.diary ? "diary" : "exact");
  const [texts, setTexts] = useState({ diary: offer.diary ?? "", exact: offer.exact });
  const [changingDate, setChangingDate] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const saving = state === "saving";
  const field = "w-full rounded-2xl border border-[#dcd9ee] bg-white px-4 text-base text-[#1d2030] outline-none focus:border-[#635bdf]";

  const save = async () => {
    if (!mood) return;
    setState("saving");
    if (!(await onSave({ mood, title: title.trim() || `Feeling ${mood}`, text: texts[version].trim(), timestamp }))) setState("failed");
  };

  return (
    <section data-journal-card aria-labelledby="keep-in-journal" onChange={onEdit} className="my-3 rounded-[24px] border border-[#dcd9ee] bg-[#faf9ff] p-4 text-left animate-fade-slide-up sm:p-5">
      <h2 id="keep-in-journal" className="text-[16px] font-semibold text-[#5148cf]">Keep this in your journal?</h2>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[15px] text-[#5d5f72]">
        <time dateTime={new Date(timestamp).toISOString()}>{fullDate(timestamp)}</time>
        {!changingDate && <button type="button" onClick={() => setChangingDate(true)} className="py-1 font-semibold text-[#5148cf] hover:underline">Change</button>}
      </p>
      {changingDate && <input type="datetime-local" aria-label="Date and time" value={toMalaysiaInput(timestamp)} max={toMalaysiaInput(offer.timestamp)} onChange={(event) => { const next = fromMalaysiaInput(event.target.value); if (Number.isFinite(next)) setTimestamp(next); }} className={`${field} mt-2 h-12 max-w-[280px]`} />}

      <div role="group" aria-label="Mood for this entry" className="mt-3.5 flex flex-wrap items-center gap-1.5">
        {!mood && <span className="mr-1 text-[15px] text-[#1d2030]">How did it feel?</span>}
        {MOODS.map((name) => (
          <button key={name} type="button" onClick={() => { setMood(name); onEdit(); }} aria-pressed={mood === name} className={`flex h-10 items-center gap-1.5 rounded-full pl-1.5 pr-3 text-sm font-medium transition-colors ${mood === name ? "bg-[#635bdf] text-white" : "bg-[#efedfe] text-[#1d2030] hover:bg-[#e3e0fd]"}`}>
            <Image src={journalMoodImage(name)} alt="" width={28} height={26} className="h-[26px] w-7 object-contain" />{name}
          </button>
        ))}
      </div>

      {offer.draftFailed && <p role="status" className="mt-3.5 text-[15px] text-[#1d2030]">A diary draft could not be written, so these are your own messages.</p>}
      {offer.diary && (
        <div role="group" aria-label="Which words to save" className="mt-3.5 inline-flex rounded-xl bg-[#ecebf5] p-1 text-sm font-semibold">
          {([["diary", "Diary draft"], ["exact", "My exact words"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={version === value} onClick={() => setVersion(value)} className={`h-9 rounded-lg px-3.5 transition-colors ${version === value ? "bg-white text-[#5148cf]" : "text-[#5d5f72] hover:text-[#1d2030]"}`}>{label}</button>
          ))}
        </div>
      )}
      <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} disabled={saving} aria-label="Title" placeholder={mood ? `Feeling ${mood}` : "Title (optional)"} className={`${field} mt-2.5 h-12 font-semibold placeholder:font-normal placeholder:text-[#6f7183]`} />
      <textarea value={texts[version]} onChange={(event) => setTexts({ ...texts, [version]: event.target.value })} disabled={saving} rows={offer.diary ? 7 : 3} aria-label="Journal entry" className={`${field} scrollbar-thin mt-2 block resize-y py-3 leading-[1.65]`} />
      {state === "failed" && <p role="alert" className="mt-2 text-sm text-rose-600">This could not be saved. Check your connection and try again.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" data-guide="keep-save" onClick={() => void save()} disabled={saving || !mood || !texts[version].trim()} className="h-11 rounded-xl bg-[#635bdf] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#524ac9] disabled:opacity-60">{saving ? "Saving…" : "Save to journal"}</button>
        <button type="button" onClick={onDecline} disabled={saving} className="h-11 rounded-xl px-4 text-[15px] font-semibold text-[#5d5f72] transition-colors hover:bg-[#ecebf5]">Not now</button>
        {!mood && <span className="text-sm text-[#5d5f72]">Choose a mood to save.</span>}
      </div>
      <p className="mt-2.5 text-[13px] text-[#5d5f72]">The mood is saved too. An assigned counsellor can see the mood, not your words.</p>
    </section>
  );
}
