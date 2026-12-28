import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { GUIDE_DIALOGS, GUIDE_STEPS, GUIDES, nextGuideStep, placeAtStar, placeGuide } from "../app/lib/guideTour.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every page has its own short guide", () => {
  for (const guide of GUIDES) {
    const steps = GUIDE_STEPS.filter((step) => step.topic === guide.id);
    // Chat has the most to explain; the other pages stay shorter.
    assert.ok(steps.length >= 3 && steps.length <= (guide.id === "chat" ? 7 : 5), `${guide.id} has ${steps.length} tips`);
    for (const step of steps) assert.equal(step.on, guide.path, step.id);
    for (const pose of guide.art ? ["wave", "point", "cheer"] : []) assert.ok(existsSync(new URL(`../public/assets/guides/${guide.art}-${pose}.webp`, import.meta.url)), `${guide.art}-${pose}`);
  }
  assert.equal(new Set(GUIDES.map((guide) => guide.art)).size, GUIDES.length);
});

test("every step marks its important words", () => {
  for (const step of GUIDE_STEPS) for (const text of [step.say, step.cheer ?? "**"]) {
    const parts = text.split("**").length;
    assert.ok(step.cheer === text || parts > 1, step.id);
    assert.equal(parts % 2, text === "**" ? 0 : 1, step.id);
  }
});

test("the things the guide points at exist in the app", () => {
  const sources = ["app/chat/page.tsx", "app/journal/page.tsx", "app/journal/MoodPath.tsx", "app/memories/page.tsx", "app/memories/ThrowbackFeed.tsx", "app/moodanalysis/page.tsx", "app/moodanalysis/MoodTiles.tsx", "app/ideaboard/page.tsx", "app/journal/NewFolderModal.tsx", "app/components/ChatJournalCard.tsx", "app/components/JournalPicker.tsx", "app/components/SettingsModal.tsx", "app/components/ContactDetails.tsx", "app/components/YourCounsellor.tsx", "app/components/JournalPeek.tsx", "app/components/JournalSources.tsx", "app/components/ScrollButtons.tsx", "app/dashboard/MoodEntryModal.tsx"].map(read).join("\n");
  const selectors = GUIDE_STEPS.flatMap((step) => [...(step.target ?? []), ...(step.press ?? []), step.appears ?? ""]).concat(Object.values(GUIDE_DIALOGS));
  for (const selector of selectors) {
    for (const [, name] of selector.matchAll(/data-guide="([^"]+)"/g)) assert.match(sources, new RegExp(`data-guide"?[=:][^>]{0,70}"${name}"`), name);
    for (const [, label] of selector.matchAll(/aria-label="([^"]+)"/g)) assert.ok(sources.includes(`"${label}"`), label);
    for (const [, id] of selector.matchAll(/(?:#|aria-labelledby=")([a-z-]+)/g)) assert.ok(sources.includes(`id="${id}"`), id);
  }
  for (const pose of new Set(["wave", "point", "think", "cheer", "bye", ...GUIDE_STEPS.flatMap((step) => step.pose ?? [])])) assert.ok(existsSync(new URL(`../public/assets/guide/star-${pose}.webp`, import.meta.url)), pose);
});

test("Next passes over what is done, and Back passes over opening pages", () => {
  const at = (id: string) => GUIDE_STEPS.findIndex((step) => step.id === id);
  assert.equal(nextGuideStep(0, 1, () => false), 0);
  assert.equal(nextGuideStep(at("hello"), 1, (step) => step.id === "hello"), at("mood"));
  assert.equal(nextGuideStep(GUIDE_STEPS.length, 1, () => false), GUIDE_STEPS.length);
  assert.equal(nextGuideStep(at("diary"), -1, () => false), at("diary"));
  assert.equal(nextGuideStep(-1, -1, () => false), 0);
});

test("the guide moves away from what it points at, and follows a drag", () => {
  const size = { width: 430, height: 200 }, view = { width: 1440, height: 820 };
  assert.deepEqual(placeGuide(size, view, null), { left: 986, top: 596, mirrored: false });
  assert.equal(placeGuide(size, view, { left: 500, top: 700, width: 720, height: 90 }).top, 24);
  const star = { width: 124, height: 124 };
  assert.deepEqual(placeAtStar({ x: 100, y: 500 }, size, star, view), { left: 38, top: 362, mirrored: true });
  assert.equal(placeAtStar({ x: 1300, y: 500 }, size, star, view).mirrored, false);
  assert.ok(placeAtStar({ x: 1440, y: 0 }, size, star, view).top >= 8);
});

test("the guide leaves when a message may be about safety", () => {
  assert.match(read("app/chat/page.tsx"), /signalChat\(safetyLevel === "none" \? "answered" : "sensitive"\)/);
  assert.match(read("app/components/GuideTour.tsx"), /signal === "sensitive"\) \{[\s\S]{0,140}close\(\)/);
});
