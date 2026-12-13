export const moodScores: Record<string, number> = { Happy: 5, Good: 4, Okay: 3, Sad: 2 };

export async function syncMoodOnlyCheckin(mood: string, timestamp: number) {

  if (!(mood in moodScores)) return;
  const date = new Date(timestamp);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || "";
  const checkinDate = `${part("year")}-${part("month")}-${part("day")}`;
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kuala_Lumpur", hour: "numeric", hourCycle: "h23",
  }).format(date));
  try {
    const response = await fetch("/api/wellbeing/checkins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkinDate,
        period: hour < 12 ? "morning" : "evening",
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
