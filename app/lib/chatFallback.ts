export function upsertBotFallback<T extends {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: string;
}>(messages: T[], botMessageId: string | null, fallback: T): T[] {
  if (botMessageId && messages.some((message) => message.id === botMessageId)) {
    return messages.map((message) =>
      message.id === botMessageId
        ? { ...message, text: fallback.text, timestamp: fallback.timestamp }
        : message,
    );
  }

  return [...messages, fallback];
}
