// A mood can be saved on its own, from a chip in the chat. Days that have such a
// mood but no diary still show it in Journal and Mood analysis. A day with a
// diary is counted once, from the diary.

export type MoodCheckin = { checkin_date: string; period: string; mood_label: string; submitted_at?: string | null };
export type MoodOnly = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; images: string[]; favorite: boolean; moodOnly: true };

const malaysiaDate = (timestamp: number) => new Date(timestamp + 8 * 3600000).toISOString().slice(0, 10);

/** One mood for each day that has no diary. The later one of a day wins. */
export function moodOnlyDays(checkins: MoodCheckin[], diaryTimestamps: number[]): MoodOnly[] {
  const written = new Set(diaryTimestamps.map(malaysiaDate));
  const days = new Map<string, MoodOnly>();
  for (const checkin of [...checkins].sort((a, b) => Number(a.period === "evening") - Number(b.period === "evening"))) {
    const date = checkin.checkin_date;
    if (written.has(date)) continue;
    // The time it was sent is only kept when it belongs to the same day.
    const sent = checkin.submitted_at ? Date.parse(checkin.submitted_at) : NaN;
    const timestamp = Number.isFinite(sent) && malaysiaDate(sent) === date ? sent : Date.parse(`${date}T${checkin.period === "morning" ? "09" : "20"}:00:00+08:00`);
    days.set(date, { id: `mood-${date}`, timestamp, title: "Mood only", mood: checkin.mood_label, excerpt: "No diary for this day.", tags: [], images: [], favorite: false, moodOnly: true });
  }
  return [...days.values()];
}

/** The student's saved moods. An empty list when they cannot be read, so diaries still show. */
export async function loadMoodCheckins(): Promise<MoodCheckin[]> {
  try {
    const response = await fetch(`/api/wellbeing/checkins?from=2000-01-01&to=${malaysiaDate(Date.now())}`, { cache: "no-store" });
    if (!response.ok) return [];
    return ((await response.json()) as { checkins?: MoodCheckin[] }).checkins ?? [];
  } catch {
    return [];
  }
}
