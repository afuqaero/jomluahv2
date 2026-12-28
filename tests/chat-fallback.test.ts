import assert from "node:assert/strict";
import test from "node:test";
import { replyProblemText, unansweredMessage } from "../app/lib/chatFallback.ts";

const student = { sender: "user" as const, text: "hello" };
const proxima = { sender: "bot" as const, text: "hi" };

test("a chat that ends with the student's message is waiting for a reply", () => {
  assert.equal(unansweredMessage([proxima, student]), student);
  assert.equal(unansweredMessage([student, proxima]), null);
  assert.equal(unansweredMessage([]), null);
});

test("the student is told whether to wait or to check the connection", () => {
  assert.match(replyProblemText("busy"), /wait a minute/i);
  assert.match(replyProblemText("connection"), /connection/i);
  assert.match(replyProblemText(null), /did not get a reply/i);
});
