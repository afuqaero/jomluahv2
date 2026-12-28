import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkStudentDetails, facultyOptions, formatPhone, normalisePhone } from "../app/lib/studentDetails.ts";
import { parseAlertUpdate } from "../app/lib/alertCases.ts";
import { summariseMoods, summarySentences, type MoodCheckin } from "../app/lib/moodSummary.ts";

const good = { full_name: " Nur  Aina ", phone: "012-345 6789", faculty: facultyOptions[0], guardian_name: "Razali", guardian_relationship: "Father", guardian_phone: "+60 19 876 5432" };

test("phone numbers are stored one way however they are typed", () => {
  for (const typed of ["0123456789", "012-345 6789", "+60 12-345 6789", "60123456789", "0060123456789"]) assert.equal(normalisePhone(typed), "+60123456789", typed);
  assert.equal(normalisePhone("+65 9123 4567"), "+6591234567");
  for (const typed of ["", "12345", "0123", "call me", "012-345 6789 ext 4"]) assert.equal(normalisePhone(typed), null, typed);
  assert.equal(formatPhone("+60123456789"), "012-345 6789");
  assert.equal(formatPhone("+601123456789"), "011-2345 6789");
  assert.equal(formatPhone("+6074537000"), "07-453 7000");
});

test("contact details need every answer and two different numbers", () => {
  const { values, errors } = checkStudentDetails(good);
  assert.deepEqual(errors, {});
  assert.equal(values.full_name, "Nur Aina");
  assert.equal(values.guardian_phone, "+60198765432");
  assert.equal(Object.keys(checkStudentDetails({}).errors).length, 6);
  assert.match(checkStudentDetails({ ...good, guardian_phone: "0123456789" }).errors.guardian_phone!, /same as your own/);
});

test("contact details never reach the AI companion", () => {
  for (const file of ["app/api/chat/route.ts", "app/lib/onboardingProfile.ts", "app/api/ai/preferences/route.ts"]) {
    assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /student_details|guardian/i, file);
  }
});

test("alert updates need the facts that make the history useful", () => {
  assert.deepEqual(parseAlertUpdate({ action: "seen" }), { update: { action: "seen" } });
  for (const body of [{}, { action: "delete" }, { action: "note", note: " " }, { action: "contact", contactWith: "student" }, { action: "contact", contactWith: "toString", outcome: "reached" }, { action: "resolve", resolution: "safe" }, { action: "note", note: "x", followUpOn: "tomorrow" }]) {
    assert.ok("error" in parseAlertUpdate(body), JSON.stringify(body));
  }
  assert.deepEqual(parseAlertUpdate({ action: "contact", contactWith: "guardian", outcome: "no_answer", note: "", followUpOn: "2026-12-30" }), { update: { action: "contact", contactWith: "guardian", outcome: "no_answer", note: "", followUpOn: "2026-12-30" } });
});

const row = (day: string, score: number, period: "morning" | "evening" = "morning"): MoodCheckin => ({ checkin_date: day, period, mood_score: score, mood_label: null, submitted_at: day });

test("the mood summary counts, compares halves, and stays quiet with little data", () => {
  const few = summariseMoods([row("2026-12-01", 2), row("2026-12-02", 5)], "2026-12-01", "2026-12-10");
  assert.equal(few.direction, null);
  assert.equal(few.totalDays, 10);
  const rising = summariseMoods([2, 2, 2, 4, 5, 5].map((score, index) => row(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-08", "2026-12-09", "2026-12-10"][index], score)), "2026-12-01", "2026-12-10");
  assert.equal(rising.direction, "higher");
  assert.equal(rising.longestSadRun, 3);
  assert.deepEqual(rising.levels.map((level) => level.count), [2, 1, 0, 3]);
  assert.deepEqual(summarySentences(summariseMoods([], "2026-12-01", "2026-12-10")), ["No mood check-ins were logged during this period."]);
});
