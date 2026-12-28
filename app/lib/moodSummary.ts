export type MoodCheckin = {
  checkin_date: string;
  period: "morning" | "evening";
  mood_score: number;
  mood_label: string | null;
  submitted_at: string;
};

export const moodLevels = [
  { label: "Happy", score: 5, color: "#ffd52e" },
  { label: "Good", score: 4, color: "#7ed957" },
  { label: "Okay", score: 3, color: "#8ed0ff" },
  { label: "Sad", score: 2, color: "#c99bff" },
] as const;

/** Check-ins from before labels were saved only carry a score. */
export function moodLabel(row: Pick<MoodCheckin, "mood_label" | "mood_score">) {
  return row.mood_label || (moodLevels.find((level) => row.mood_score >= level.score)?.label ?? "Sad");
}

export function toDate(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

export function dayStamp(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
export const longDate = (day: string) => toDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
export const shortDate = (day: string) => toDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const mean = (scores: number[]) => scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;

/** Everything the student profile and the PDF report say about one period, worked out once. */
export function summariseMoods(checkins: MoodCheckin[], from: string, to: string) {
  const rows = [...checkins].sort((a, b) => a.checkin_date.localeCompare(b.checkin_date) || (a.period === b.period ? 0 : a.period === "morning" ? -1 : 1));
  const byDay = new Map<string, MoodCheckin[]>();
  for (const row of rows) byDay.set(row.checkin_date, [...(byDay.get(row.checkin_date) ?? []), row]);
  const days = [...byDay].map(([day, entries]) => ({ day, average: mean(entries.map((entry) => entry.mood_score))!, entries }));

  const totalDays = Math.max(1, dayNumber(to) - dayNumber(from) + 1);
  const levels = moodLevels.map((level) => {
    const count = rows.filter((row) => moodLabel(row) === level.label).length;
    return { ...level, count, share: rows.length ? count / rows.length : 0 };
  });
  const middle = dayNumber(from) + totalDays / 2;
  const early = rows.filter((row) => dayNumber(row.checkin_date) < middle).map((row) => row.mood_score);
  const late = rows.filter((row) => dayNumber(row.checkin_date) >= middle).map((row) => row.mood_score);
  // Two or three check-ins on one side say too little to call it a change.
  const change = early.length >= 3 && late.length >= 3 ? mean(late)! - mean(early)! : null;
  const direction = change === null ? null : change >= 0.3 ? "higher" as const : change <= -0.3 ? "lower" as const : "steady" as const;

  let sadRun = 0, longestSadRun = 0, previous = Number.NaN;
  for (const { day, entries } of days) {
    const sad = entries.some((entry) => moodLabel(entry) === "Sad");
    sadRun = sad ? (dayNumber(day) === previous + 1 ? sadRun + 1 : 1) : 0;
    longestSadRun = Math.max(longestSadRun, sadRun);
    previous = dayNumber(day);
  }

  return {
    rows, days, totalDays, levels, change, direction, longestSadRun,
    average: mean(rows.map((row) => row.mood_score)),
    morning: mean(rows.filter((row) => row.period === "morning").map((row) => row.mood_score)),
    evening: mean(rows.filter((row) => row.period === "evening").map((row) => row.mood_score)),
    mostCommon: rows.length ? [...levels].sort((a, b) => b.count - a.count)[0] : null,
  };
}

export type MoodSummary = ReturnType<typeof summariseMoods>;

export const directionText = { higher: "Higher", lower: "Lower", steady: "About the same" } as const;

/** Plain sentences a counsellor can read out. They describe the check-ins and never diagnose. */
export function summarySentences(summary: MoodSummary) {
  const { rows, days, totalDays, mostCommon, average, direction, morning, evening, longestSadRun } = summary;
  if (!rows.length || !mostCommon || average === null) return ["No mood check-ins were logged during this period."];
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const sentences = [
    `${plural(rows.length, "mood check-in")} on ${days.length} of ${plural(totalDays, "day")}. The average mood was ${average.toFixed(1)} out of 5.`,
    `The most common mood was ${mostCommon.label}, in ${plural(mostCommon.count, "check-in")} (${Math.round(mostCommon.share * 100)}%).`,
  ];
  if (direction) sentences.push(direction === "steady" ? "Mood was about the same in both halves of the period." : `Mood was ${direction} in the second half of the period than in the first.`);
  if (morning !== null && evening !== null && Math.abs(morning - evening) >= 0.3) sentences.push(`${morning > evening ? "Mornings" : "Evenings"} were usually better than ${morning > evening ? "evenings" : "mornings"} (${Math.max(morning, evening).toFixed(1)} against ${Math.min(morning, evening).toFixed(1)}).`);
  if (longestSadRun >= 2) sentences.push(`The longest run of days with a Sad check-in was ${longestSadRun} days in a row.`);
  return sentences;
}
