import test from "node:test";
import assert from "node:assert/strict";
import { formatDraftTurns, fromMalaysiaInput, normaliseDraftTurns, ownWords, parseJournalDraft, toMalaysiaInput } from "../app/lib/chatJournalDraft.ts";

test("a model reply becomes a title and an entry", () => {
  assert.deepEqual(parseJournalDraft("**A hard presentation**\n\nI froze today.\n\nI felt small."), { title: "A hard presentation", text: "I froze today.\n\nI felt small." });
  assert.equal(parseJournalDraft("Title: Penat\n\nAku penat.")?.title, "Penat");
  assert.equal(parseJournalDraft("Only one line"), null);
  assert.equal(parseJournalDraft(null), null);
});

test("only real chat turns are used, and own words leave out the companion", () => {
  const turns = normaliseDraftTurns([{ sender: "user", text: " I froze " }, { sender: "bot", text: "That is hard" }, { sender: "system", text: "x" }, { sender: "user", text: " " }, null, { sender: "user", text: "Yes" }]);
  assert.equal(formatDraftTurns(turns), "Student: I froze\nJomLuah: That is hard\nStudent: Yes");
  assert.equal(ownWords(turns), "I froze\n\nYes");
  assert.deepEqual(normaliseDraftTurns("x"), []);
});

test("the date field shows and reads Malaysian time", () => {
  const time = Date.parse("2026-12-27T10:23:00Z");
  assert.equal(toMalaysiaInput(time), "2026-12-27T18:23");
  assert.equal(fromMalaysiaInput("2026-12-27T18:23"), time);
});
