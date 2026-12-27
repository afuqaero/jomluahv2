import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const journalSource = readFileSync("app/journal/page.tsx", "utf8");
const moodSource = readFileSync("app/moodanalysis/page.tsx", "utf8");
const modalSource = readFileSync("app/dashboard/MoodEntryModal.tsx", "utf8");

test("journal and mood saves guard against concurrent submissions", () => {
  for (const source of [journalSource, moodSource]) {
    assert.match(source, /submitInFlightRef/);
    assert.match(source, /submitInFlightRef\.current/);
    assert.match(source, /finally/);
  }
});

test("mood entry actions are disabled while a save is in progress", () => {
  assert.match(modalSource, /isSubmitting\?: boolean/);
  assert.match(modalSource, /disabled=\{isSubmitting \|\| needsMood\}/);
});
