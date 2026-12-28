/** Why the last message has no reply. Null when it was left unanswered earlier, for example by a refresh. */
export type ReplyProblem = "busy" | "connection" | null;

/** The student's message still waiting for a reply, if the chat ends with one. */
export function unansweredMessage<T extends { sender: "bot" | "user"; text: string }>(messages: T[]): T | null {
  const last = messages.at(-1);
  return last?.sender === "user" ? last : null;
}

export function replyProblemText(problem: ReplyProblem) {
  if (problem === "busy") return "You sent a lot of messages at once. Wait a minute, then try again.";
  if (problem === "connection") return "I could not reply just now. Check your connection and try again.";
  return "This message did not get a reply yet.";
}
