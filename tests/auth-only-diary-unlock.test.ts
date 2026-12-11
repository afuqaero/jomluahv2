import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const loginSource = readFileSync("app/login/page.tsx", "utf8");
const memoriesSource = readFileSync("app/memories/page.tsx", "utf8");
const moodAnalysisSource = readFileSync("app/moodanalysis/page.tsx", "utf8");
const chatSource = readFileSync("app/chat/page.tsx", "utf8");
const journalSource = readFileSync("app/journal/page.tsx", "utf8");

test("login owns private-key bootstrap instead of redirecting with a locked session", () => {
  assert.doesNotMatch(loginSource, /Private chat key bootstrap skipped after successful sign-in/);
  assert.match(loginSource, /await unlockChatForLogin\(userId, password, rememberChatOnDevice\)/);
});

test("protected pages do not render a second diary password form", () => {
  for (const source of [memoriesSource, moodAnalysisSource]) {
    assert.doesNotMatch(source, /Unlock your private diary/);
    assert.doesNotMatch(source, /unlockAndMigrateChat/);
    assert.doesNotMatch(source, /type=\"password\"/);
  }
});

test("protected pages send users back to the login gate when the key is unavailable", () => {
  for (const source of [chatSource, journalSource, memoriesSource, moodAnalysisSource]) {
    assert.match(source, /reason=private-history/);
  }
});
