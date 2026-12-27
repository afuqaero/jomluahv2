export const moodScores: Record<string, number> = { Happy: 5, Good: 4, Okay: 3, Sad: 2 };

export type CheckinSlot = { checkinDate: string; period: "morning" | "evening" };

// One check-in is kept for each Malaysian morning and evening.
export function getCheckinSlot(timestamp: number): CheckinSlot {
  const date = new Date(timestamp);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kuala_Lumpur", hour: "numeric", hourCycle: "h23",
  }).format(date));
  return { checkinDate: `${part("year")}-${part("month")}-${part("day")}`, period: hour < 12 ? "morning" : "evening" };
}

/** The mood already saved for this morning or evening, or null. Throws if it cannot be read. */
export async function readMoodCheckin(slot: CheckinSlot): Promise<string | null> {
  const response = await fetch(`/api/wellbeing/checkins?from=${slot.checkinDate}&to=${slot.checkinDate}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Mood check-in could not be read");
  const { checkins } = await response.json() as { checkins: Array<{ period: string; mood_label: string }> };
  return checkins.find((checkin) => checkin.period === slot.period)?.mood_label ?? null;
}

/** Puts back the mood that a check-in replaced, or removes the check-in if there was none. */
export async function undoMoodCheckin(timestamp: number, previousMood: string | null): Promise<boolean> {
  if (previousMood) return Boolean(await syncMoodOnlyCheckin(previousMood, timestamp));
  const { checkinDate, period } = getCheckinSlot(timestamp);
  try {
    const response = await fetch(`/api/wellbeing/checkins?date=${checkinDate}&period=${period}`, { method: "DELETE" });
    return response.ok;
  } catch {
    return false;
  }
}

export async function syncMoodOnlyCheckin(mood: string, timestamp: number) {

  if (!(mood in moodScores)) return;
  const { checkinDate, period } = getCheckinSlot(timestamp);
  try {
    const response = await fetch("/api/wellbeing/checkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkinDate,
        period,
        moodScore: moodScores[mood],
        moodLabel: mood,
      }),
    });
    if (!response.ok) console.error("Mood-only counselor check-in could not be saved");
    return response.ok;
  } catch {
    console.error("Mood-only counselor check-in could not be saved");
    return false;
  }
}
