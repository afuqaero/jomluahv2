// Which old diaries come back on the Memories page, and which picture stands in
// when a diary has no photo. Days are counted in Malaysia time (UTC+8 all year).

export type ThrowbackEntry = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; images: string[] };
export type Throwback<E> = { entry: E; when: string };
export type LookBack<E> = { id: string; title: string; month?: string; art: string; entries: E[] };

const DAY = 86400000;
/** A diary rests for a week before it can come back. */
const REST_DAYS = 7;
/** The page keeps looking for older diaries until it has this many. */
const ENOUGH = 3;

const dayOf = (timestamp: number) => Math.floor((timestamp + 8 * 3600000) / DAY);
const dateOf = (day: number) => new Date(day * DAY);
const yearOf = (timestamp: number) => dateOf(dayOf(timestamp)).getUTCFullYear();
const monthOf = (timestamp: number) => { const date = dateOf(dayOf(timestamp)); return date.getUTCFullYear() * 12 + date.getUTCMonth(); };
const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** The same date some months earlier. 31 May minus one month is 30 April. */
function monthsBefore(day: number, months: number) {
  const date = dateOf(day), month = date.getUTCFullYear() * 12 + date.getUTCMonth() - months;
  const last = new Date(Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0)).getUTCDate();
  return Date.UTC(Math.floor(month / 12), month % 12, Math.min(date.getUTCDate(), last)) / DAY;
}

function howLongAgo(days: number) {
  if (days < 30) return `${plural(Math.floor(days / 7), "week")} ago`;
  if (days < 365) return `${plural(Math.floor(days / 30.44) || 1, "month")} ago`;
  return `${plural(Math.floor(days / 365.25) || 1, "year")} ago`;
}

export function pickThrowbacks<E extends ThrowbackEntry>(entries: E[], now: number): Throwback<E>[] {
  const today = dayOf(now);
  const old = entries.filter((entry) => today - dayOf(entry.timestamp) >= REST_DAYS);
  if (!old.length) return [];

  const oldest = Math.min(...old.map((entry) => dayOf(entry.timestamp)));
  const marks: { day: number; label: string; reach: number }[] = [];
  for (let years = Math.floor((today - oldest + 3) / 365); years >= 1; years--) marks.push({ day: monthsBefore(today, years * 12), label: plural(years, "year"), reach: 3 });
  for (const months of [6, 3, 1]) marks.push({ day: monthsBefore(today, months), label: plural(months, "month"), reach: 3 });
  marks.push({ day: today - 7, label: "1 week", reach: 1 });

  const usedDays = new Set<number>();
  const found: Throwback<E>[] = [];
  for (const { day, label, reach } of marks) {
    const away = (entry: E) => Math.abs(dayOf(entry.timestamp) - day);
    // The closest day wins. On the same day, a diary with a photo goes first.
    const [entry] = old
      .filter((item) => away(item) <= reach && !usedDays.has(dayOf(item.timestamp)))
      .sort((a, b) => away(a) - away(b) || Number(b.images.length > 0) - Number(a.images.length > 0) || b.timestamp - a.timestamp);
    if (!entry) continue;
    usedDays.add(dayOf(entry.timestamp));
    found.push({ entry, when: away(entry) ? `${label} ago this week` : `${label} ago today` });
  }

  // On a quiet date, other old diaries come back instead. They change every day, and lighter days go first.
  const turn = (entry: E) => (dayOf(entry.timestamp) * 7919 + today * 104729) % 9973;
  const spare = old.filter((entry) => !usedDays.has(dayOf(entry.timestamp))).sort((a, b) => Number(a.mood === "Sad") - Number(b.mood === "Sad") || turn(a) - turn(b));
  for (const entry of spare) {
    if (found.length >= ENOUGH) break;
    if (usedDays.has(dayOf(entry.timestamp))) continue;
    usedDays.add(dayOf(entry.timestamp));
    found.push({ entry, when: howLongAgo(today - dayOf(entry.timestamp)) });
  }
  return found.sort((a, b) => a.entry.timestamp - b.entry.timestamp);
}

/** When the first memory comes back, for a student whose diaries are all still new. */
export function firstReturn(entries: ThrowbackEntry[]) {
  return entries.length ? Math.min(...entries.map((entry) => entry.timestamp)) + REST_DAYS * DAY : null;
}

/** This year, last month, this month, then one part for every earlier year. Empty parts are left out. */
export function lookBack<E extends ThrowbackEntry>(entries: E[], now: number): LookBack<E>[] {
  const newest = [...entries].sort((a, b) => b.timestamp - a.timestamp);
  const year = yearOf(now), month = monthOf(now);
  const name = (index: number) => new Intl.DateTimeFormat("en-MY", { month: "long", timeZone: "UTC" }).format(Date.UTC(Math.floor(index / 12), index % 12, 1));
  const inYear = (value: number) => newest.filter((entry) => yearOf(entry.timestamp) === value);
  const inMonth = (value: number) => newest.filter((entry) => monthOf(entry.timestamp) === value);
  const older = [...new Set(newest.map((entry) => yearOf(entry.timestamp)))].filter((value) => value < year);
  return [
    { id: "this-year", title: `Your ${year}`, art: "tag-excited", entries: inYear(year) },
    { id: "last-month", title: "Last month", month: name(month - 1), art: "day", entries: inMonth(month - 1) },
    { id: "this-month", title: "This month", month: name(month), art: "write", entries: inMonth(month) },
    ...older.map((value) => ({ id: `year-${value}`, title: `Your ${value}`, art: "reflect", entries: inYear(value) })),
  ].filter((part) => part.entries.length > 0);
}

// Pictures are chosen from the student's own words, in English or Bahasa Melayu.
const HARD: [RegExp, string][] = [
  [/\b(tired|sleep|asleep|awake|penat|letih|tidur|mengantuk)\b/i, "tag-tired"],
  [/\b(stress\w*|deadlines?|tekanan|serabut|pressure|overwhelm\w*|too much)\b/i, "heavy"],
];
const SOFT: [RegExp, string][] = [
  [/\b(mak|ibu|mama|abah|ayah|adik|kakak|abang|family|keluarga|mum|mom|dad|sister|brother|kampung|birthday|hari jadi|flowers?)\b/i, "tag-grateful"],
  [/\b(won|win|menang|team|badminton|futsal|bola|together|bersama|groupmates?|kawan|friends?|housemates?)\b/i, "lift"],
  [/\b(study|studied|exam|test|quiz|class|kelas|library|assignment|fyp|chapter|lecture|belajar|presentation)\b/i, "books"],
  [/\b(eat|ate|food|lunch|dinner|breakfast|coffee|kopi|teh|makan|masak|cook\w*)\b/i, "tag-peaceful"],
  [/\b(walk\w*|run|running|gym|jog\w*|hike|hiking|jalan|senaman)\b/i, "streak"],
  [/\b(sleep|slept|tired|penat|tidur|rest|rehat)\b/i, "tag-tired"],
];
const MOOD_ART: Record<string, string> = { Happy: "mood-happy", Good: "mood-good", Okay: "mood-okay", Sad: "mood-sad" };
const TAG_ART = ["grateful", "excited", "tired", "hopeful", "peaceful"];

/** The picture for a diary without a photo. `used` keeps neighbours from sharing one. */
export function artFor(entry: ThrowbackEntry, used: string[] = []) {
  const words = `${entry.title} ${entry.excerpt} ${entry.tags.join(" ")}`;
  const sad = entry.mood === "Sad";
  const tags = entry.tags.map((tag) => tag.toLowerCase()).filter((tag) => TAG_ART.includes(tag) && (!sad || tag === "tired")).map((tag) => `tag-${tag}`);
  const choices = [...(sad ? HARD : SOFT).filter(([pattern]) => pattern.test(words)).map(([, art]) => art), ...tags, MOOD_ART[entry.mood] ?? "mood-okay"];
  return choices.find((art) => !used.includes(art)) ?? choices[0];
}
