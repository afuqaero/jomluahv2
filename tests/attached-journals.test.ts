import test from "node:test";
import assert from "node:assert/strict";
import { collectJournalIds, EMPTY_JOURNAL_NOTE, formatAttachedJournals, normaliseJournalIds } from "../app/lib/attachedJournals.ts";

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
  assert.match(text, /\[Journal: Entry 1 \| 2026-12-21\] mood: Sad\n {2}I failed my quiz/);
  assert.match(formatAttachedJournals([entry(1, EMPTY_JOURNAL_NOTE)], 1, 500), /only the mood/);
});

test("long entries stay inside the budget and missing entries are admitted", () => {
  assert.ok(formatAttachedJournals([entry(1, "a".repeat(9000)), entry(2, "b")], 2, 400).length <= 1610);
  assert.match(formatAttachedJournals([], 1, 400), /could not be opened/);
  assert.equal(formatAttachedJournals([], 0, 400), "");
});
