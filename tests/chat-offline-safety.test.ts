import assert from "node:assert/strict";
import test from "node:test";
import { offlineSafetyReply } from "../app/lib/chatSafety.ts";
import { enforceChatRateLimit } from "../app/lib/chatRateLimit.ts";

test("a message about being at risk gets every helpline when no reply can be fetched", () => {
  for (const text of ["aku nak bunuh diri", "I want to kill myself", "I feel hopeless", "rasa nak hilang terus"]) {
    const reply = offlineSafetyReply(text) ?? "";
    for (const line of [/999/, /Befrienders/, /15999/]) assert.match(reply, line, text);
  }
});

test("a short answer after a worrying message still gets the helplines", () => {
  assert.match(offlineSafetyReply("ya", ["aku nak bunuh diri"]) ?? "", /selamat tak sekarang[\s\S]*15999/);
});

test("an ordinary message gets no safety reply", () => {
  assert.equal(offlineSafetyReply("my exam was hard", ["I like cats"]), null);
});

test("each account has its own chat limit, and drafts are counted apart", () => {
  const now = Date.now();
  for (let sent = 0; sent < 20; sent += 1) assert.equal(enforceChatRateLimit("student-a", now).allowed, true);
  assert.equal(enforceChatRateLimit("student-a", now).allowed, false);
  assert.equal(enforceChatRateLimit("student-b", now).allowed, true);
  assert.equal(enforceChatRateLimit("draft:student-a", now).allowed, true);
  assert.equal(enforceChatRateLimit("student-a", now + 60_001).allowed, true);
});
