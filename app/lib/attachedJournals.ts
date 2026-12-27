// Journal entries a student chose to talk about in a chat. The chat message
// keeps only a reference; the server reads the entry itself for each reply.
export type JournalReference = { id: string; title: string; mood: string; timestamp: string };
export type AttachedJournal = JournalReference & { excerpt: string | null };

export const MAX_ATTACHED_JOURNALS = 3;
export const EMPTY_JOURNAL_NOTE = "No additional notes for this entry.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Entries used anywhere in a conversation, most recently attached first. */
export function collectJournalIds(messages: Array<{ journal?: { id: string } }>): string[] {
  const ids = messages.flatMap((message) => message.journal ? [message.journal.id] : []).reverse();
  return [...new Set(ids)].slice(0, MAX_ATTACHED_JOURNALS);
}

export function normaliseJournalIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === "string" && UUID.test(id)).map((id) => id.toLowerCase());
  return [...new Set(ids)].slice(0, MAX_ATTACHED_JOURNALS);
}

export function journalNote(entry: { excerpt: string | null }): string {
  const note = entry.excerpt?.trim() ?? "";
  return note === EMPTY_JOURNAL_NOTE ? "" : note;
}

/** Private context for the model. The newest entry gets the most room. */
export function formatAttachedJournals(entries: AttachedJournal[], requested: number, maxTokens: number): string {
  if (requested === 0) return "";
  const missing = requested > entries.length
    ? "An attached journal entry could not be opened. Say so plainly, do not guess what it said, and invite the student to tell you about it."
    : "";
  if (entries.length === 0) return missing;
  const header = "Journal entries the student attached to this conversation, newest attachment first. Continue from what they wrote: refer to specific details and do not ask them to repeat it. An entry shows how they felt on its date, so ask how things are now instead of assuming.";
  let room = maxTokens * 4 - header.length - missing.length;
  const blocks: string[] = [];
  for (const entry of entries) {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date(entry.timestamp));
    const label = `- [Journal: ${entry.title.slice(0, 120)} | ${day}] mood: ${entry.mood}\n  `;
    if (room < label.length + 80) break;
    const note = journalNote(entry) || "No words were written, only the mood.";
    const available = room - label.length;
    const block = label + (note.length > available ? `${note.slice(0, available - 1)}…` : note);
    blocks.push(block);
    room -= block.length;
  }
  return [header, ...blocks, missing].filter(Boolean).join("\n");
}
