import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const sidebarSource = readFileSync(new URL("../app/components/AppSidebar.tsx", import.meta.url), "utf8");
const chatSource = readFileSync(new URL("../app/chat/page.tsx", import.meta.url), "utf8");
const moodAnalysisSource = readFileSync(new URL("../app/moodanalysis/page.tsx", import.meta.url), "utf8");
const memoriesSource = readFileSync(new URL("../app/memories/page.tsx", import.meta.url), "utf8");
const preferencesSource = readFileSync(new URL("../app/api/ai/preferences/route.ts", import.meta.url), "utf8");

test("mobile navigation has no obsolete new-entry plus action", () => {
  assert.doesNotMatch(sidebarSource, /aria-label="New entry menu"/);
});

test("companion AI mounts mobile navigation and exposes conversation history", () => {
  assert.match(chatSource, /import AppSidebar, \{ MobileBottomNav \} from "\.\.\/components\/AppSidebar"/);
  assert.match(chatSource, /aria-label="Open conversation history"/);
  assert.match(chatSource, /<MobileBottomNav hidden=\{isHistoryOpen \|\| isHistoryClosing\} \/>/);
  assert.match(chatSource, /<SidebarSimple/);
  assert.doesNotMatch(chatSource, /UserCircle/);
});

test("mobile bottom navigation can hide behind an open sidebar", () => {
  assert.match(sidebarSource, /hidden = false/);
  assert.match(sidebarSource, /if \(hidden\) return null/);
  assert.match(moodAnalysisSource, /<MobileBottomNav hidden=\{isSidebarOpen\}/);
});

test("mobile navigation follows the requested workspace order", () => {
  const labels = [...sidebarSource.matchAll(/href="(\/chat|\/journal|\/memories|\/moodanalysis|\/ideaboard)"/g)].map((match) => match[1]);
  assert.deepEqual(labels.slice(-5), ["/chat", "/journal", "/memories", "/moodanalysis", "/ideaboard"]);
});

test("obsolete settings route is not linked from the app", () => {
  assert.doesNotMatch(moodAnalysisSource, /href="\/settings"/);
});

test("standalone memory-settings route is not retained", () => {
  assert.equal(existsSync(new URL("../app/memory-settings/page.tsx", import.meta.url)), false);
});

test("memories page has no saved-memory manager action", () => {
  assert.doesNotMatch(memoriesSource, /Manage saved memories/);
});

test("preferences route has a compatibility fallback for older Data API schemas", () => {
  assert.match(preferencesSource, /const basePreferenceColumns/);
  assert.match(preferencesSource, /isSchemaMismatch\(error\)/);
});
