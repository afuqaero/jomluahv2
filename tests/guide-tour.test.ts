import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { GUIDE_PATHS, GUIDE_STEPS, nextGuideStep, placeGuide } from "../app/lib/guideTour.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every guide step waits for something the student does", () => {
  for (const step of GUIDE_STEPS) assert.ok(step.path || step.appears || step.leaves || step.answered, step.id);
  assert.deepEqual(GUIDE_STEPS.flatMap((step) => step.path ?? []).sort(), [...GUIDE_PATHS].sort());
});

test("the things the guide points at exist in the app", () => {
  const sources = ["app/chat/page.tsx", "app/journal/page.tsx", "app/components/ChatJournalCard.tsx", "app/dashboard/MoodEntryModal.tsx"].map(read).join("\n");
  for (const name of ["new-chat", "moods", "composer", "diary-moods"]) assert.ok(sources.includes(`data-guide="${name}"`), name);
  assert.match(sources, /data-journal-card/);
  assert.match(sources, /id="mood-modal-title"/);
  for (const pose of ["wave", "point", "think", "cheer", "bye"]) assert.ok(existsSync(new URL(`../public/assets/guide/star-${pose}.webp`, import.meta.url)), pose);
});

test("steps already done are passed over, but a message must really be sent", () => {
  assert.equal(GUIDE_STEPS[nextGuideStep(0, () => true)].id, "send");
  assert.equal(nextGuideStep(0, () => false), 0);
  assert.equal(nextGuideStep(GUIDE_STEPS.length, () => true), GUIDE_STEPS.length);
});

test("the guide moves away from what it points at", () => {
  const size = { width: 430, height: 200 }, view = { width: 1440, height: 820 };
  const free = placeGuide(size, view, null);
  assert.deepEqual(free, { left: 986, top: 596 });
  assert.equal(placeGuide(size, view, { left: 500, top: 700, width: 720, height: 90 }).top, 24);
});

test("the guide leaves when a message may be about safety", () => {
  assert.match(read("app/chat/page.tsx"), /signalChat\(safetyLevel === "none" \? "answered" : "sensitive"\)/);
  assert.match(read("app/components/GuideTour.tsx"), /signal === "sensitive"\) \{[\s\S]{0,140}close\(\)/);
});
