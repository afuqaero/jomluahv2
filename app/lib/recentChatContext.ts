// Cross-chat context. Chat messages are encrypted in the browser, so the
// server cannot read earlier conversations. The browser, which already
// decrypts the student's recent chats for the history sidebar, sends a short
// digest of the latest other chats with each request. The server only uses it
// for that one reply and never stores it.

export type RecentChatMessage = { sender: "user" | "bot"; text: string };
export type RecentChatDigest = { title: string; lastActivity: string; messages: RecentChatMessage[] };
export type RecentChatSource = {
  id: string;
  title: string;
  lastActivity: string;
  messages: Array<{ sender: string; text: string; createdAt: string }>;
};

export const MAX_RECENT_CHATS = 3;
export const MAX_RECENT_CHAT_MESSAGES = 8;
export const MAX_RECENT_CHAT_MESSAGE_CHARS = 400;
export const RECENT_CHAT_WINDOW_DAYS = 14;

const LOCKED_TITLE = "Locked conversation";

function clean(text: string, max: number) {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

function isSender(value: unknown): value is "user" | "bot" {
  return value === "user" || value === "bot";
}

/** Browser side: pick the latest other chats and keep only their last few turns. */
export function buildRecentChatDigests(
  chats: RecentChatSource[],
  currentSessionId: string | null,
  now: Date = new Date(),
): RecentChatDigest[] {
  const oldest = now.getTime() - RECENT_CHAT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return chats
    .filter((chat) => chat.id !== currentSessionId && new Date(chat.lastActivity).getTime() >= oldest)
    .sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime())
    .map((chat) => ({
      title: chat.title === LOCKED_TITLE ? "" : clean(chat.title, 120),
      lastActivity: chat.lastActivity,
      messages: [...chat.messages]
        .filter((message) => isSender(message.sender) && message.text.trim().length > 0)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .slice(-MAX_RECENT_CHAT_MESSAGES)
        .map((message) => ({ sender: message.sender as "user" | "bot", text: clean(message.text, MAX_RECENT_CHAT_MESSAGE_CHARS) })),
    }))
    .filter((chat) => chat.messages.some((message) => message.sender === "user"))
    .slice(0, MAX_RECENT_CHATS);
}

/** Server side: never trust the shape or size of what the browser sent. */
export function normaliseRecentChats(value: unknown): RecentChatDigest[] {
  if (!Array.isArray(value)) return [];
  const digests: RecentChatDigest[] = [];
  for (const item of value.slice(0, MAX_RECENT_CHATS)) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<{ title: unknown; lastActivity: unknown; messages: unknown }>;
    const lastActivity = typeof candidate.lastActivity === "string" && !Number.isNaN(Date.parse(candidate.lastActivity))
      ? new Date(candidate.lastActivity).toISOString()
      : "";
    const messages = Array.isArray(candidate.messages)
      ? candidate.messages
        .filter((message): message is RecentChatMessage => Boolean(message)
          && typeof message === "object"
          && isSender((message as RecentChatMessage).sender)
          && typeof (message as RecentChatMessage).text === "string"
          && (message as RecentChatMessage).text.trim().length > 0)
        .slice(-MAX_RECENT_CHAT_MESSAGES)
        .map((message) => ({ sender: message.sender, text: clean(message.text, MAX_RECENT_CHAT_MESSAGE_CHARS) }))
      : [];
    if (!messages.some((message) => message.sender === "user")) continue;
    digests.push({
      title: typeof candidate.title === "string" ? clean(candidate.title, 120) : "",
      lastActivity,
      messages,
    });
  }
  return digests;
}

/** Text block for the model's private context, clipped to a rough token budget (characters / 4). */
export function formatRecentChatContext(chats: RecentChatDigest[], maxTokens: number): string {
  if (chats.length === 0 || maxTokens <= 0) return "";
  const header = "Recent conversations from the student's other chats, most recent first. Treat them as background: use them only when they help with the latest message, trust the latest message if anything conflicts, and do not list or quote them unless the student asks.";
  const maxChars = maxTokens * 4;
  let text = header;
  for (const chat of chats) {
    const date = chat.lastActivity ? chat.lastActivity.slice(0, 10) : "recent";
    const lines = [`\n- [Chat: ${chat.title || "Untitled"} | ${date}]`,
      ...chat.messages.map((message) => `  ${message.sender === "user" ? "Student" : "JomLuah"}: ${message.text}`)];
    const block = lines.join("\n");
    if (text.length + block.length > maxChars) {
      const room = maxChars - text.length;
      if (room > 120) text += block.slice(0, room);
      break;
    }
    text += block;
  }
  return text === header ? "" : text;
}
