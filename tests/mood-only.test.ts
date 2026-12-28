import assert from "node:assert/strict";
import test from "node:test";
import { moodOnlyDays } from "../app/lib/moodOnly.ts";

test("a chat mood shows on its day, once, and never beside a diary", () => {
  const checkins = [
    { checkin_date: "2026-12-26", period: "evening", mood_label: "Sad" },
    { checkin_date: "2026-12-26", period: "morning", mood_label: "Happy" },
    { checkin_date: "2026-12-27", period: "morning", mood_label: "Good", submitted_at: "2026-12-26T23:00:00Z" },
    { checkin_date: "2026-12-28", period: "evening", mood_label: "Okay" },
  ];
  // The diary was written at 00:30 on the 28th in Malaysia.
  const days = moodOnlyDays(checkins, [Date.parse("2026-12-27T16:30:00Z")]);
  assert.deepEqual(days.map((day) => [day.id, day.mood]), [["mood-2026-12-26", "Sad"], ["mood-2026-12-27", "Good"]]);
});
