/** Finds the patterns the Mood analysis tiles show, from saved diary moods. */
export type MoodName = "Happy" | "Good" | "Okay" | "Sad";
export type MoodEntry = { id: number | string; timestamp: number; mood: string; title: string; excerpt: string; tags: string[] };
export type Finding<E extends MoodEntry = MoodEntry> = { key: string; entries: E[]; light: number };
export type DayTime = "morning" | "afternoon" | "evening" | "night";

/** Fewer diaries than this is a coincidence, not a pattern. */
export const MIN_ENTRIES = 3;
const CLEAR_SHARE = 0.6;
const DAY_MS = 24 * 60 * 60 * 1000;

const malaysia = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kuala_Lumpur", ...options });
const weekdayFormat = malaysia({ weekday: "long" });
const hourFormat = malaysia({ hour: "numeric", hourCycle: "h23" });

export const isLight = (entry: { mood: string }) => entry.mood === "Happy" || entry.mood === "Good";
export const weekdayOf = (timestamp: number) => weekdayFormat.format(timestamp);
export const dayTimeOf = (timestamp: number): DayTime => {
  const hour = Number(hourFormat.format(timestamp));
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  return hour >= 18 && hour < 22 ? "evening" : "night";
};

export const withinWeeks = <E extends MoodEntry>(entries: E[], weeks: number, now: number) =>
  entries.filter((entry) => entry.timestamp > now - weeks * 7 * DAY_MS && entry.timestamp <= now);

function group<E extends MoodEntry>(entries: E[], keysOf: (entry: E) => string[]): Finding<E>[] {
  const groups = new Map<string, E[]>();
  for (const entry of entries) for (const key of new Set(keysOf(entry))) groups.set(key, [...(groups.get(key) ?? []), entry]);
  return [...groups].map(([key, list]) => ({ key, entries: list, light: list.filter(isLight).length }));
}

const heavy = (finding: Finding) => finding.entries.length - finding.light;

/** The group with the highest share, if it has enough diaries and a clear majority. */
function strongest<E extends MoodEntry>(findings: Finding<E>[], count: (finding: Finding<E>) => number) {
  const share = (finding: Finding<E>) => count(finding) / finding.entries.length;
  return findings
    .filter((finding) => finding.entries.length >= MIN_ENTRIES && share(finding) >= CLEAR_SHARE)
    .sort((a, b) => share(b) - share(a) || b.entries.length - a.entries.length)[0] ?? null;
}

export function findPatterns<E extends MoodEntry>(entries: E[]) {
  const light = (finding: Finding<E>) => finding.light;
  const tags = group(entries, (entry) => entry.tags);
  const moods = group(entries, (entry) => [entry.mood]).sort((a, b) => b.entries.length - a.entries.length);
  return {
    // A tie has no "most often" mood.
    common: moods[0] && moods[0].entries.length !== moods[1]?.entries.length ? moods[0] : null,
    lift: strongest(tags, light),
    weigh: strongest(tags, heavy),
    day: strongest(group(entries, (entry) => [weekdayOf(entry.timestamp)]), light),
    time: strongest(group(entries, (entry) => [dayTimeOf(entry.timestamp)]), light),
  };
}

export const weekLabel = (mood: string | undefined) =>
  mood === "Happy" ? "Lighter" : mood === "Good" ? "Steady" : mood ? "Quieter" : "No diary";

/** One line for the week, in the same three words as the chart. */
export function weekLine(moods: string[]) {
  if (!moods.length) return "A quiet place to begin";
  const count = { Lighter: 0, Steady: 0, Quieter: 0 };
  for (const mood of moods) count[weekLabel(mood) as keyof typeof count] += 1;
  const [first, second] = Object.entries(count).sort((a, b) => b[1] - a[1]);
  return first[1] === second[1] ? "A mix of different days" : `Mostly ${first[0].toLowerCase()} so far`;
}
