import assert from "node:assert/strict";
import test from "node:test";
import { upsertBotFallback } from "../app/lib/chatFallback.ts";

type TestMessage = { id: string; sender: "bot" | "user"; text: string; timestamp: string };
const userMessage: TestMessage = { id: "user-1", sender: "user", text: "hello", timestamp: "10:30 PM" };
const blankBotMessage: TestMessage = { id: "bot-1", sender: "bot", text: "", timestamp: "10:30 PM" };
const fallback: TestMessage = { id: "bot-1", sender: "bot", text: "Connection fallback", timestamp: "10:30 PM" };

test("connection fallback replaces the existing typing placeholder", () => {
  const messages = upsertBotFallback([userMessage, blankBotMessage], "bot-1", fallback);

  assert.equal(messages.length, 2);
  assert.equal(messages[1].text, "Connection fallback");
});

test("connection fallback is appended when no placeholder exists", () => {
  const messages = upsertBotFallback([userMessage], null, fallback);

  assert.equal(messages.length, 2);
  assert.equal(messages[1].text, "Connection fallback");
});
