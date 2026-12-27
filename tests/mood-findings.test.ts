import assert from "node:assert/strict";
import test from "node:test";
import { dayTimeOf, findPatterns, weekdayOf, weekLine, withinWeeks, type MoodEntry } from "../app/lib/moodFindings.ts";

const at = (iso: string) => new Date(`${iso}+08:00`).getTime();
let id = 0;
const entry = (iso: string, mood: string, ...tags: string[]): MoodEntry => ({ id: ++id, timestamp: at(iso), mood, title: "", excerpt: "", tags });

test("days and times follow Malaysia, not the server", () => {
  assert.equal(weekdayOf(at("2026-12-28T01:00")), "Monday");
  assert.equal(dayTimeOf(at("2026-12-28T04:59")), "night");
  assert.equal(dayTimeOf(at("2026-12-28T05:00")), "morning");
  assert.equal(dayTimeOf(at("2026-12-28T12:00")), "afternoon");
  assert.equal(dayTimeOf(at("2026-12-28T18:00")), "evening");
  assert.equal(dayTimeOf(at("2026-12-28T22:00")), "night");
});

test("two diaries are not a pattern, three are", () => {
  const two = [entry("2026-12-04T19:00", "Happy", "Hopeful"), entry("2026-12-11T19:00", "Good", "Hopeful")];
  assert.equal(findPatterns(two).lift, null);
  const found = findPatterns([...two, entry("2026-12-18T19:00", "Happy", "Hopeful")]);
  assert.equal(found.lift?.key, "Hopeful");
  assert.equal(found.day?.key, "Friday");
  assert.equal(found.time?.key, "evening");
  assert.equal(found.weigh, null);
});

test("an even split and a tie claim nothing", () => {
  const found = findPatterns([
    entry("2026-12-01T09:00", "Happy", "Tired"), entry("2026-12-02T09:00", "Happy", "Tired"),
    entry("2026-12-03T09:00", "Sad", "Tired"), entry("2026-12-04T09:00", "Sad", "Tired"),
  ]);
  assert.deepEqual([found.common, found.lift, found.weigh, found.time], [null, null, null, null]);
});

test("an empty journal has no findings", () => {
  assert.deepEqual(Object.values(findPatterns([])), [null, null, null, null, null]);
  assert.equal(weekLine([]), "A quiet place to begin");
  assert.equal(weekLine(["Happy", "Sad"]), "A mix of different days");
  assert.equal(weekLine(["Okay", "Sad", "Good"]), "Mostly quieter so far");
});

test("the period leaves out older diaries", () => {
  const list = [entry("2026-12-20T10:00", "Good"), entry("2026-11-01T10:00", "Good")];
  assert.equal(withinWeeks(list, 4, at("2026-12-27T10:00")).length, 1);
  assert.equal(withinWeeks(list, 12, at("2026-12-27T10:00")).length, 2);
});
