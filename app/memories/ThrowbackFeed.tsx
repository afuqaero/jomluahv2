"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChatCircleDots, X } from "@phosphor-icons/react";
import GuideStar from "../components/GuideStar";
import { artFor, firstReturn, lookBack, pickThrowbacks, type LookBack, type ThrowbackEntry } from "../lib/throwback";

const FACES: Record<string, string> = { Happy: "happy", Good: "good", Okay: "neutral", Sad: "sad" };
const NO_WORDS = "No additional notes for this entry.";
const PER_PAGE = 24;
const LONG = 320;

const format = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", ...options }); return (timestamp: number) => f.format(timestamp); };
const fullDate = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shortDate = format({ day: "numeric", month: "short", year: "numeric" });
const dayMonth = format({ day: "numeric", month: "long" });
const weekday = format({ weekday: "long", day: "numeric", month: "long" });

const moodKey = (mood: string) => FACES[mood] ?? "neutral";
const words = (entry: ThrowbackEntry) => (entry.excerpt === NO_WORDS ? "" : entry.excerpt);
const Face = ({ mood }: { mood: string }) => <Image src={`/assets/moods/mood-${moodKey(mood)}.svg`} alt="" width={60} height={60} />;
const Art = ({ name }: { name: string }) => <Image className="tb-art" src={`/assets/mood-tiles/${name}.webp`} alt="" width={480} height={480} sizes="320px" />;
const Photo = ({ src, alt }: { src: string; alt: string }) => <Image src={src} alt={alt} width={960} height={720} unoptimized />;
const Chat = ({ entry }: { entry: ThrowbackEntry }) => <Link className="tb-chat" href={`/chat?entryId=${entry.id}`}><ChatCircleDots size={20} weight="duotone" />Chat about this</Link>;

/** Photos come first. A diary without one gets a picture picked from its words, with the title set large beside it. */
function Picture({ entry, art }: { entry: ThrowbackEntry; art: string }) {
  if (!entry.images.length) return <div className={`tb-poster tb-${moodKey(entry.mood)}`}><h3>{entry.title}</h3><Art name={art} /></div>;
  const shown = entry.images.slice(0, 3);
  return (
    <div className={`tb-photos tb-photos-${shown.length}`}>
      {shown.map((src, i) => <Photo key={i} src={src} alt={`Photo ${i + 1} from ${entry.title}`} />)}
      {entry.images.length > 3 && <span>+{entry.images.length - 3} more</span>}
    </div>
  );
}

type Props = { entries: ThrowbackEntry[]; now: number };

export default function ThrowbackFeed({ entries, now }: Props) {
  const [ready, setReady] = useState<string[]>([]);
  const [part, setPart] = useState<LookBack<ThrowbackEntry> | null>(null);
  const [reading, setReading] = useState<ThrowbackEntry | null>(null);
  const [limit, setLimit] = useState(PER_PAGE);
  const dialog = useRef<HTMLDialogElement>(null);
  const isOpen = Boolean(part || reading);

  const memories = useMemo(() => {
    const used: string[] = [];
    return pickThrowbacks(entries, now).map((memory) => {
      const art = artFor(memory.entry, used);
      if (!memory.entry.images.length) used.push(art);
      return { ...memory, art };
    });
  }, [entries, now]);
  const parts = useMemo(() => lookBack(entries, now), [entries, now]);
  const latest = useMemo(() => entries.reduce<ThrowbackEntry | null>((last, entry) => (!last || entry.timestamp > last.timestamp ? entry : last), null), [entries]);
  const comesBack = firstReturn(entries);

  useEffect(() => { if (isOpen && !dialog.current?.open) dialog.current?.showModal(); }, [isOpen]);
  useEffect(() => { dialog.current?.scrollTo(0, 0); }, [reading, part]);
  const close = () => dialog.current?.close();

  return (
    <div className="tb">
      <header className="tb-cover">
        <div>
          <h1>On this day</h1>
          <p>{dayMonth(now)}. {memories.length ? `${memories.length} ${memories.length === 1 ? "memory" : "memories"} came back to you.` : "Your memories come back here."}</p>
        </div>
        <Image src="/assets/guide/star-heart.webp" alt="" width={403} height={480} priority />
      </header>

      <div className={`tb-cols ${parts.length ? "" : "tb-alone"}`}>
        <div className="tb-posts">
          {memories.map(({ entry, when, art }, i) => {
            const resting = entry.mood === "Sad" && !ready.includes(entry.id);
            const text = words(entry), long = text.length > LONG;
            return (
              <article key={entry.id} data-guide={i ? undefined : "throwback"}>
                <h2>{when}</h2>
                <p className="tb-date">Throwback Memory from {fullDate(entry.timestamp)}</p>
                {resting ? (
                  <div className="tb-rest">
                    <GuideStar pose="care" flip={false} lookAt={null} />
                    <h3>This was a heavy day</h3>
                    <p>Look back only if you feel like it.</p>
                    <button type="button" className="tb-button" onClick={() => setReady([...ready, entry.id])}>Show me</button>
                  </div>
                ) : (
                  <>
                    <Picture entry={entry} art={art} />
                    <div className="tb-words">
                      {entry.images.length > 0 && <h3>{entry.title}</h3>}
                      {text && <p>{long ? `${text.slice(0, LONG).trimEnd()}…` : text}</p>}
                      {(long || entry.images.length > 3) && <button type="button" onClick={() => setReading(entry)}>{long ? "Read all of it" : "See all photos"}</button>}
                    </div>
                    {latest && latest.id !== entry.id && (
                      <div className="tb-then">
                        <span><Face mood={entry.mood} /><small>You then</small><b>{entry.mood}</b></span><i />
                        <span><Face mood={latest.mood} /><small>Your latest diary</small><b>{latest.mood}</b></span>
                      </div>
                    )}
                    <Chat entry={entry} />
                  </>
                )}
              </article>
            );
          })}

          {memories.length > 0 ? (
            <p className="tb-end">That&apos;s all for today. To read or write any day, open your <Link href="/journal">Journal</Link>.</p>
          ) : (
            <section data-guide="memory-wait" className="tb-wait">
              <Image src="/assets/friends/friend-cloud.webp" alt="" width={467} height={480} />
              <h2>{comesBack ? `Your first memory comes back on ${weekday(comesBack)}` : "Write a diary, and it will come back to you"}</h2>
              <p>A week after you write something, JomLuah brings it back here. Then again after a month, three months, six months and every year.</p>
              <Link className="tb-button" href="/journal">Write in your Journal <ArrowRight weight="bold" size={16} /></Link>
            </section>
          )}
        </div>

        {parts.length > 0 && (
          <aside data-guide="look-back" className="tb-parts" aria-labelledby="look-back-title">
            <h2 id="look-back-title">Look back together</h2>
            {parts.map((item) => (
              <button key={item.id} type="button" className={`tb-part tb-${item.id}`} onClick={() => { setLimit(PER_PAGE); setPart(item); }}>
                <Art name={item.art} /><b>{item.title}</b><small>{item.month ? `${item.month}, ` : ""}{item.entries.length} {item.entries.length === 1 ? "diary" : "diaries"}</small>
              </button>
            ))}
          </aside>
        )}
      </div>

      <dialog ref={dialog} className="tb-dialog" aria-labelledby="tb-dialog-title" onClose={() => { setPart(null); setReading(null); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        {isOpen && (
          <div>
            <header>
              {part && reading && <button type="button" onClick={() => setReading(null)} aria-label={`Back to ${part.title}`}><ArrowLeft weight="bold" size={18} /></button>}
              <h2 id="tb-dialog-title">{reading ? reading.title : part?.month ? `${part.title}, ${part.month}` : part?.title}</h2>
              <button type="button" onClick={close} aria-label="Close memories" title="Close"><X weight="bold" size={18} /></button>
            </header>
            {reading ? (
              <article className="tb-read">
                <p className="tb-mood"><Face mood={reading.mood} />{reading.mood}, {fullDate(reading.timestamp)}</p>
                {!reading.images.length && <span className={`tb-thumb tb-wide tb-${moodKey(reading.mood)}`}><Art name={artFor(reading)} /></span>}
                {reading.images.map((src, i) => <Photo key={i} src={src} alt={`Photo ${i + 1} from ${reading.title}`} />)}
                <p>{words(reading) || "You saved only a mood on this day."}</p>
                <Chat entry={reading} />
              </article>
            ) : part && (
              <>
                <div className="tb-wall">
                  {part.entries.slice(0, limit).map((entry, i, list) => (
                    <button key={entry.id} type="button" onClick={() => setReading(entry)}>
                      <span className={`tb-thumb tb-${moodKey(entry.mood)}`}>{entry.images.length ? <Photo src={entry.images[0]} alt="" /> : <Art name={artFor(entry, i ? [artFor(list[i - 1])] : [])} />}</span>
                      <b>{entry.title}</b>
                      <small><Face mood={entry.mood} />{shortDate(entry.timestamp)}</small>
                    </button>
                  ))}
                </div>
                {part.entries.length > limit && <button type="button" className="tb-button" onClick={() => setLimit(limit + PER_PAGE)}>Show older ones</button>}
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
