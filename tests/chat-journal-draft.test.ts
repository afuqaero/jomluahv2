import test from "node:test";
import assert from "node:assert/strict";
import { formatDraftTurns, fromMalaysiaInput, normaliseDraftTurns, ownWords, parseJournalDraft, storyToOffer, toMalaysiaInput } from "../app/lib/chatJournalDraft.ts";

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

test("the journal card waits for a story, and leaves diary lookups alone", () => {
  const me = (text: string) => ({ sender: "user", text });
  const bot = { sender: "bot", text: "I hear you." };
  const story = [me("I had a long day"), bot, me("My slide froze in class"), bot, me("I felt so small after"), bot];
  assert.equal(storyToOffer(story.slice(0, 4)), null);
  assert.equal(storyToOffer(story)?.length, 6);
  assert.equal(storyToOffer([...story.slice(0, 4), me("Apa yang jadi hari tu?"), bot]), null);
  assert.equal(storyToOffer([...story.slice(0, 4), me("Cuba tengok jurnal saya pasal mak"), bot]), null);
  assert.equal(storyToOffer([{ ...me("I want to talk about this"), journal: {} }, bot, ...story]), null);
});
