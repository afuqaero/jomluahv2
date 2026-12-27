import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { artFor, firstReturn, lookBack, pickThrowbacks } from "../app/lib/throwback.ts";

const at = (date: string, time = "12:00") => Date.parse(`${date}T${time}:00+08:00`);
const entry = (date: string, more: object = {}) => ({ id: date, timestamp: at(date), title: "A day", mood: "Good", excerpt: "", tags: [] as string[], images: [] as string[], ...more });
const now = at("2026-12-27");
const picks = (list: ReturnType<typeof entry>[], when = now) => pickThrowbacks(list, when).map((memory) => [memory.entry.id, memory.when]);

test("diaries come back on their dates, oldest first", () => {
  assert.deepEqual(picks([entry("2024-12-27"), entry("2025-12-27"), entry("2026-06-27"), entry("2026-09-25"), entry("2026-11-27"), entry("2026-12-20"), entry("2026-12-26")]), [
    ["2024-12-27", "2 years ago today"], ["2025-12-27", "1 year ago today"], ["2026-06-27", "6 months ago today"],
    ["2026-09-25", "3 months ago this week"], ["2026-11-27", "1 month ago today"], ["2026-12-20", "1 week ago today"],
  ]);
});

test("a diary younger than a week does not come back yet", () => {
  const fresh = [entry("2026-12-22"), entry("2026-12-27")];
  assert.deepEqual(picks(fresh), []);
  assert.equal(firstReturn(fresh), at("2026-12-29"));
  assert.deepEqual(picks(fresh, firstReturn(fresh)!), [["2026-12-22", "1 week ago today"]]);
  assert.equal(firstReturn([]), null);
});

test("other old diaries fill a quiet date, one a day, lighter days first", () => {
  const list = [entry("2026-10-10", { mood: "Sad" }), entry("2026-10-12"), entry("2026-10-14"), entry("2026-10-16"), entry("2026-10-16", { id: "same day" })];
  const found = pickThrowbacks(list, now);
  assert.equal(found.length, 3);
  assert.ok(found.every((memory) => memory.entry.mood === "Good" && memory.when === "2 months ago"));
});

test("a photo wins on the same day, and days follow Malaysia time", () => {
  assert.deepEqual(picks([entry("2025-12-27"), entry("2025-12-27", { id: "photo", images: ["x"] })])[0], ["photo", "1 year ago today"]);
  assert.equal(picks([entry("2025-12-27", { timestamp: at("2025-12-27", "00:10") })], at("2026-12-27", "00:20"))[0][1], "1 year ago today");
  assert.equal(picks([entry("2026-04-30")], at("2026-05-31"))[0][1], "1 month ago today");
});

test("look back shows this year, last month, this month and only the older years that exist", () => {
  const titles = (list: ReturnType<typeof entry>[], when = now) => lookBack(list, when).map((part) => [part.month ? `${part.title}, ${part.month}` : part.title, part.entries.length]);
  assert.deepEqual(titles([entry("2026-12-02"), entry("2026-11-02"), entry("2026-03-02")]), [["Your 2026", 3], ["Last month, November", 1], ["This month, December", 1]]);
  assert.deepEqual(titles([entry("2023-05-01"), entry("2025-05-01"), entry("2026-05-01")]), [["Your 2026", 1], ["Your 2025", 1], ["Your 2023", 1]]);
  assert.deepEqual(titles([entry("2026-12-30")], at("2027-01-02")), [["Last month, December", 1], ["Your 2026", 1]]);
  assert.deepEqual(titles([]), []);
});

test("a diary without a photo gets a fitting picture", () => {
  assert.equal(artFor(entry("2026-01-01", { title: "Balik kampung", excerpt: "Mak masak" })), "tag-grateful");
  assert.equal(artFor(entry("2026-01-01", { title: "Library all day" }), ["books"]), "mood-good");
  assert.equal(artFor(entry("2026-01-01", { mood: "Sad", title: "Fought with friends", tags: ["Grateful"] })), "mood-sad");
  assert.equal(artFor(entry("2026-01-01", { mood: "Sad", title: "Penat sangat" })), "tag-tired");
  for (const art of ["books", "heavy", "lift", "streak", "day", "write", "reflect", "mood-happy", "mood-okay", "tag-peaceful"]) assert.ok(existsSync(new URL(`../public/assets/mood-tiles/${art}.webp`, import.meta.url)), art);
});
