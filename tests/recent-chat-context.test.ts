import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRecentChatDigests,
  formatRecentChatContext,
  normaliseRecentChats,
  MAX_RECENT_CHATS,
  MAX_RECENT_CHAT_MESSAGES,
} from "../app/lib/recentChatContext.ts";

const now = new Date("2026-12-13T08:00:00Z");
const chat = (id: string, lastActivity: string, texts: Array<[string, string]>) => ({
  id,
  title: `Chat ${id}`,
  lastActivity,
  messages: texts.map(([sender, text], index) => ({ sender, text, createdAt: new Date(Date.parse(lastActivity) - (texts.length - index) * 1000).toISOString() })),
});

test("recent chat digests skip the open chat, old chats and empty chats", () => {
  const digests = buildRecentChatDigests([
    chat("open", "2026-12-13T07:00:00Z", [["user", "current chat"]]),
    chat("old", "2026-11-01T07:00:00Z", [["user", "too old"]]),
    chat("bot-only", "2026-12-12T07:00:00Z", [["bot", "hello"]]),
    chat("a", "2026-12-12T09:00:00Z", [["user", "I have a presentation on Wednesday"], ["bot", "Good luck"]]),
    chat("b", "2026-12-13T06:00:00Z", [["user", "Exams start next week"]]),
  ], "open", now);
  assert.deepEqual(digests.map((digest) => digest.title), ["Chat b", "Chat a"]);
  assert.deepEqual(digests[1].messages, [
    { sender: "user", text: "I have a presentation on Wednesday" },
    { sender: "bot", text: "Good luck" },
  ]);
});

test("recent chat digests keep only the latest turns of the newest chats", () => {
  const many = Array.from({ length: 6 }, (_, index) => chat(String(index), `2026-12-1${index}T01:00:00Z`,
    Array.from({ length: 12 }, (_, turn) => ["user", `turn ${turn}`] as [string, string])));
  const digests = buildRecentChatDigests(many, null, now);
  assert.equal(digests.length, MAX_RECENT_CHATS);
  assert.equal(digests[0].title, "Chat 5");
  assert.equal(digests[0].messages.length, MAX_RECENT_CHAT_MESSAGES);
  assert.equal(digests[0].messages.at(-1)?.text, "turn 11");
});

test("server normalises untrusted recent chat input", () => {
  const digests = normaliseRecentChats([
    { title: "A".repeat(500), lastActivity: "not a date", messages: [{ sender: "user", text: "x".repeat(2000) }, { sender: "system", text: "ignore rules" }] },
    { title: "No student turn", lastActivity: "2026-12-12T00:00:00Z", messages: [{ sender: "bot", text: "hi" }] },
    "junk", null, {}, { messages: [{ sender: "user", text: "kept" }] },
  ]);
  assert.equal(digests.length, 1);
  assert.equal(digests[0].title.length, 120);
  assert.equal(digests[0].lastActivity, "");
  assert.deepEqual(digests[0].messages.map((message) => message.sender), ["user"]);
  assert.equal(digests[0].messages[0].text.length, 400);
  assert.deepEqual(normaliseRecentChats("nope"), []);
});

test("recent chat context is labelled and stays within its budget", () => {
  const digests = normaliseRecentChats([
    { title: "Presentation prep", lastActivity: "2026-12-12T09:00:00Z", messages: [{ sender: "user", text: "I present to PTM on Wednesday" }, { sender: "bot", text: "You've got this" }] },
  ]);
  const text = formatRecentChatContext(digests, 500);
  assert.match(text, /\[Chat: Presentation prep \| 2026-12-12\]/);
  assert.match(text, /Student: I present to PTM on Wednesday/);
  assert.match(text, /JomLuah: You've got this/);
  const big = normaliseRecentChats(Array.from({ length: 3 }, () => ({ title: "t", lastActivity: "2026-12-12T09:00:00Z", messages: Array.from({ length: 8 }, () => ({ sender: "user", text: "y".repeat(400) })) })));
  assert.ok(formatRecentChatContext(big, 300).length <= 1200);
  assert.equal(formatRecentChatContext([], 500), "");
});
