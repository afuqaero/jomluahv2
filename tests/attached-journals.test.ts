import test from "node:test";
import { journalSafetyLead, urgentReplyFor, urgentSafetyReply, urgentSafetyReplyEnglish } from "../app/lib/chatSafety.ts";
import assert from "node:assert/strict";
import { asksAboutAttachedJournal, collectJournalIds, EMPTY_JOURNAL_NOTE, formatAttachedJournals, messageWithJournal, normaliseJournalIds } from "../app/lib/attachedJournals.ts";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const entry = (n: number, excerpt: string) => ({ id: id(n), title: `Entry ${n}`, mood: "Sad", timestamp: "2026-12-20T17:00:00Z", excerpt });

test("a conversation keeps its attached entries, newest first and without repeats", () => {
  const messages = [{ journal: { id: id(1) } }, {}, { journal: { id: id(2) } }, { journal: { id: id(1) } }];
  assert.deepEqual(collectJournalIds(messages), [id(1), id(2)]);
});

test("the server accepts only a few valid entry ids", () => {
  assert.deepEqual(normaliseJournalIds("x"), []);
  assert.deepEqual(normaliseJournalIds([id(1), "1; drop", 4, id(1), id(2), id(3), id(4)]), [id(1), id(2), id(3)]);
});

test("the entry's words, mood and Malaysian date reach the model", () => {
  const text = formatAttachedJournals([entry(1, "I failed my quiz")], 1, 500);
  assert.match(text, /"Entry 1", written Monday,? 21 December 2026, mood: Sad\n {2}I failed my quiz/);
  assert.match(formatAttachedJournals([entry(1, EMPTY_JOURNAL_NOTE)], 1, 500), /only the mood/);
});

test("long entries stay inside the budget and missing entries are admitted", () => {
  assert.ok(formatAttachedJournals([entry(1, "a".repeat(9000)), entry(2, "b")], 2, 400).length <= 1610);
  assert.match(formatAttachedJournals([], 1, 400), /could not be opened/);
  assert.equal(formatAttachedJournals([], 0, 400), "");
});

test("a question sent with an entry carries the entry and its own date", () => {
  const text = messageWithJournal("what happen this day eh", entry(1, "Baked a cake"));
  assert.match(text, /21 December 2026/);
  assert.match(text, /Baked a cake/);
  assert.ok(text.endsWith("what happen this day eh"));
  assert.ok(messageWithJournal("hi", entry(1, "a".repeat(9000))).length < 1900);
});

test("the attached entry is the subject unless the student asks for something else", () => {
  assert.equal(asksAboutAttachedJournal("what happen this day eh", true), true);
  assert.equal(asksAboutAttachedJournal("kenapa hari tu saya sedih", false), true);
  assert.equal(asksAboutAttachedJournal("compare with my other entries", true), false);
  assert.equal(asksAboutAttachedJournal("what did I write last week", false), false);
});

test("an alarm raised by an attached entry talks about the day first, and only about the day", () => {
  assert.match(journalSafetyLead("Hari pelik", "Awak jatuh longkang hari tu, mesti malu dan penat."), /^Awak jatuh longkang/);
  for (const unsafe of ["", "Awak tanya pasal bunuh diri.", "x".repeat(401)]) {
    assert.match(journalSafetyLead("Hari **pelik** [x]", unsafe), /^Saya dah baca catatan awak \*\*Hari pelik x\*\*\./);
  }
});

test("the fixed safety message follows the student's language and keeps every number", () => {
  assert.equal(urgentReplyFor("saya nak mati"), urgentSafetyReply);
  assert.equal(urgentReplyFor("i want to die"), urgentSafetyReplyEnglish);
  for (const reply of [urgentSafetyReply, urgentSafetyReplyEnglish]) for (const number of ["999", "03-7627 2929", "15999", "+607-453 7465"]) assert.ok(reply.includes(number));
});
