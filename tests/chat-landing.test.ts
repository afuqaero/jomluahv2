import assert from "node:assert/strict";
import test from "node:test";
import { FRESH_LOGIN_MS, shouldStartNewChat } from "../app/lib/chatLanding.ts";

const signedInAt = "2026-12-27T10:00:00.000Z";
const loginTime = Date.parse(signedInAt);
const yesterday = "2026-12-26T21:00:00.000Z";

test("a student who just signed in starts with a new chat", () => {
  assert.equal(shouldStartNewChat({ signedInAt, lastMessageAt: yesterday, now: loginTime + 5_000 }), true);
  assert.equal(shouldStartNewChat({ signedInAt, lastMessageAt: null, now: loginTime + 5_000 }), true);
});

test("a student a few minutes into the session returns to the latest chat", () => {
  assert.equal(shouldStartNewChat({ signedInAt, lastMessageAt: yesterday, now: loginTime + FRESH_LOGIN_MS }), false);
});

test("a chat already started since signing in is never hidden", () => {
  assert.equal(shouldStartNewChat({ signedInAt, lastMessageAt: "2026-12-27T10:00:40.000Z", now: loginTime + 60_000 }), false);
});

test("an unknown sign-in time keeps the latest chat", () => {
  assert.equal(shouldStartNewChat({ signedInAt: undefined, lastMessageAt: yesterday, now: loginTime }), false);
});
