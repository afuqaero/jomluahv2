import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const sidebarSource = readFileSync(new URL("../app/components/AppSidebar.tsx", import.meta.url), "utf8");
const chatSource = readFileSync(new URL("../app/chat/page.tsx", import.meta.url), "utf8");
const moodAnalysisSource = readFileSync(new URL("../app/moodanalysis/page.tsx", import.meta.url), "utf8");
const memoriesSource = readFileSync(new URL("../app/memories/page.tsx", import.meta.url), "utf8");
const preferencesSource = readFileSync(new URL("../app/api/ai/preferences/route.ts", import.meta.url), "utf8");
const journalSource = readFileSync(new URL("../app/journal/page.tsx", import.meta.url), "utf8");
const journalRedesignSource = readFileSync(new URL("../app/journal-redesign/page.tsx", import.meta.url), "utf8");
const journalRedesignVariantsSource = readFileSync(new URL("../app/journal-redesign/variant-preview.tsx", import.meta.url), "utf8");
const cartoonJournalSource = readFileSync(new URL("../app/journal-redesign/cartoon-preview.tsx", import.meta.url), "utf8");
const proxySource = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
const ideasSource = readFileSync(new URL("../app/ideaboard/page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/preview/design1/page.tsx", import.meta.url), "utf8");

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

test("student pages expose mobile logout that routes to login", () => {
  assert.match(sidebarSource, /export function MobileLogoutButton/);
  assert.match(sidebarSource, /router\.replace\("\/login"\)/);
  assert.match(chatSource, /const handleChatLogout = async/);
  assert.match(journalSource, /<MobileLogoutButton(?: tone="dark")? \/>/);
  assert.match(memoriesSource, /<MobileLogoutButton \/>/);
  assert.match(ideasSource, /<MobileLogoutButton \/>/);
  assert.doesNotMatch(moodAnalysisSource, /aria-label="User Profile"/);
  assert.doesNotMatch(moodAnalysisSource, /router\.push\("\/"\)/);
});

test("mobile layouts omit desktop-only chat logout and keep mobile-first journal content", () => {
  assert.doesNotMatch(chatSource, /<MobileLogoutButton \/>/);
  assert.match(journalSource, /sm:hidden/);
  assert.match(journalSource, /How are you feeling\?/);
  assert.match(ideasSource, /<div className="hidden text-left max-w-xl lg:block">/);
});

test("mood analysis mobile uses the responsive desktop information architecture", () => {
  assert.match(moodAnalysisSource, /if \(isMobileDevice && false\)/);
  assert.match(moodAnalysisSource, /<MobileLogoutButton \/>/);
  assert.match(moodAnalysisSource, /How you&apos;ve been[\s\S]*feeling\./);
  assert.match(moodAnalysisSource, /Your week/);
  assert.match(moodAnalysisSource, /A small reflection/);
  assert.match(moodAnalysisSource, /Journalled days/);
});

test("journal mobile shell keeps the mood card content", () => {
  assert.match(journalSource, /bg-\[#5f5de8\][\s\S]*sm:hidden/);
  assert.match(journalSource, /Your private journal/);
  assert.match(journalSource, /How are you feeling\?/);
  assert.match(journalSource, /onClick=\{\(\) => openNewEntry\(mood\.name\)\}/);
  assert.match(journalSource, /aria-label=\{`Log mood \$\{mood\.name\}`\}/);
  assert.match(journalSource, /Start with how you feel/);
  assert.match(journalSource, /What is on your mind today\?/);
  assert.match(journalSource, /-mt-14[\s\S]*lg:pb-12/);
});

test("journal redesign stays isolated as a public preview", () => {
  assert.match(journalRedesignSource, /Redesign preview/);
  assert.match(journalRedesignSource, /What is on your mind today\?/);
  assert.match(proxySource, /pathname === "\/journal-redesign"/);
  assert.doesNotMatch(journalSource, /journal-redesign/);
});

test("journal redesign variants stay separate from the real Journal route", () => {
  assert.match(journalRedesignVariantsSource, /pastel-garden/);
  assert.match(journalRedesignVariantsSource, /sticker-notebook/);
  assert.match(journalRedesignVariantsSource, /midnight-cloud/);
  assert.match(proxySource, /pathname\.startsWith\("\/journal-redesign\/"\)/);
  assert.doesNotMatch(journalSource, /journal-redesign/);
});

test("cartoon Journal preview keeps the blue shell and interactive mood buddies", () => {
  assert.match(cartoonJournalSource, /Cartoon preview/);
  assert.match(cartoonJournalSource, /Your feelings have a little company/);
  assert.match(cartoonJournalSource, /Mood buddies/);
  assert.match(cartoonJournalSource, /onClick=\{\(\) => setSelectedMood\(mood\.name\)\}/);
  assert.match(proxySource, /pathname\.startsWith\("\/journal-redesign\/"\)/);
  assert.doesNotMatch(journalSource, /cartoon-preview/);
});

test("homepage Companion AI action stays in the card heading", () => {
  assert.match(homeSource, /<h3 className="feature-title">Companion AI<\/h3>[\s\S]*<Link href="\/chat" className="feature-open-link"/);
  assert.doesNotMatch(homeSource, /<p className="feature-desc">[\s\S]*<Link href="\/chat" className="feature-open-link"/);
});

test("mobile chat composer has a safe viewport inset", () => {
  assert.match(chatSource, /w-full shrink-0 px-4 pb-6 pt-4 sm:px-5 sm:pt-5 lg:px-0/);
});

test("mobile conversation rows support long-press actions", () => {
  assert.match(chatSource, /mobileChatMenu/);
  assert.match(chatSource, /onPointerDown=\{\(\) => startChatLongPress\(chat\)\}/);
  assert.match(chatSource, /Pin conversation/);
  assert.match(chatSource, /Rename conversation/);
  assert.match(chatSource, /Delete conversation/);
  assert.match(chatSource, /500\);/);
});

test("chat sidebar transitions are animated", () => {
  const globalCssSource = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(chatSource, /chat-shell-grid/);
  assert.match(chatSource, /animate-chat-history-in/);
  assert.match(chatSource, /animate-backdrop-fade/);
  assert.match(chatSource, /duration-280/);
  assert.match(globalCssSource, /\.chat-shell-grid\.is-collapsed/);
  assert.match(globalCssSource, /\.animate-chat-history-in/);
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
