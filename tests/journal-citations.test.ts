import assert from "node:assert/strict";
import test from "node:test";
import { findCitedEntry, plainJournalCitations, readJournalCitations } from "../app/lib/journalCitations.ts";

const reply = "You laughed a lot [Journal: Teh tarik with Mira | 2026-12-24]. You also wrote it again [Journal: Teh tarik with Mira | 2026-12-24] and rested [Journal: Balik kampung | 2026-12-05].";

test("marks become numbers and each entry is listed once", () => {
  const { text, sources } = readJournalCitations(reply);
  assert.deepEqual(sources, [{ title: "Teh tarik with Mira", day: "2026-12-24" }, { title: "Balik kampung", day: "2026-12-05" }]);
  assert.equal(text.includes("[Journal:"), false);
  assert.equal(text.match(/⟦1⟧/g)?.length, 2);
  assert.equal(text.match(/⟦2⟧/g)?.length, 1);
});

test("a half-written mark stays hidden while the reply is arriving", () => {
  for (const cut of ["[", "[Jour", "[Journal: Teh", "[Journal: Teh tarik | 2026-1"]) assert.equal(readJournalCitations(`I found it ${cut}`, true).text, "I found it");
  assert.equal(readJournalCitations("I found it [", false).text, "I found it [");
});

test("other brackets and links are left alone", () => {
  const text = "Read [this page](https://example.com) or [Journal] notes.";
  assert.deepEqual(readJournalCitations(text, true), { text, sources: [] });
});

test("copied text names the entry in plain words", () => {
  assert.equal(plainJournalCitations("Nice [Journal: Exam week | 2026-10-01]."), "Nice (Exam week, Thu, 1 Oct 2026).");
});

test("the entry is matched by title and day, never by title alone", () => {
  const entries = [{ title: "Exam week", timestamp: "2026-10-01T18:00:00Z" }, { title: "Exam week", timestamp: "2026-03-01T10:00:00Z" }];
  assert.equal(findCitedEntry({ title: "Exam week", day: "2026-10-01" }, entries), entries[0]);
  assert.equal(findCitedEntry({ title: "Exam week", day: "2026-06-01" }, entries), undefined);
  assert.equal(findCitedEntry({ title: "Invented", day: "2026-10-01" }, entries), undefined);
});

test("a list item that starts with a mark stays a list item", () => {
  const { text } = readJournalCitations("- [Journal: Video call | 2026-12-24] Mak jumpa filter.\n2. [Journal: Kurma | 2026-12-20] Masa azan.");
  assert.equal(text, "- ⟦1⟧ Mak jumpa filter.\n2. ⟦2⟧ Masa azan.");
});
