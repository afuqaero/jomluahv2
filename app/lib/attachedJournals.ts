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

function journalDay(timestamp: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(timestamp));
}

const SENT_WITH_MESSAGE_LIMIT = 1500;

/** The student's message with the entry they attached to it, so "this day" has something to point at. */
export function messageWithJournal(text: string, entry: AttachedJournal): string {
  const day = journalDay(entry.timestamp);
  const note = journalNote(entry);
  const words = !note ? "No words were written, only the mood."
    : note.length > SENT_WITH_MESSAGE_LIMIT ? `${note.slice(0, SENT_WITH_MESSAGE_LIMIT - 1)}…` : note;
  return `<attached_journal_entry title=${JSON.stringify(entry.title.slice(0, 120))} date="${day}" mood=${JSON.stringify(entry.mood)}>\n${words}\n</attached_journal_entry>\n\nMy message about this entry from ${day}:\n${text}`;
}

const OTHER_RECORDS = /\b(?:other|others|another|compare|all|journals|diaries|entries|history|trends?|patterns?|remember|forget|save|memory|memories|lain|lupa|simpan|semua|banding(?:kan)?|sejarah|ingat|memori)\b/i;
const POINTS_AT_ENTRY = /\b(?:(?:this|that) (?:day|entry|journal|diary)|hari (?:tu|itu)|(?:journal|jurnal|diari|diary) (?:ni|ini|tu|itu))\b/i;

/** True when the question is about the attached entry, so searching for other entries would only distract. */
export function asksAboutAttachedJournal(text: string, justAttached: boolean): boolean {
  return !OTHER_RECORDS.test(text) && (justAttached || POINTS_AT_ENTRY.test(text));
}

/** Private context for the model. The newest entry gets the most room. */
export function formatAttachedJournals(entries: AttachedJournal[], requested: number, maxTokens: number): string {
  if (requested === 0) return "";
  const missing = requested > entries.length
    ? "An attached journal entry could not be opened. Say so plainly, do not guess what it said, and invite the student to tell you about it."
    : "";
  if (entries.length === 0) return missing;
  const header = "Journal entries the student attached to this conversation, newest attachment first. These are the subject of the conversation. Unless the latest message is clearly about something else, answer from the newest entry first. Words like \"this\", \"it\", \"this day\", \"that day\", \"hari ni\" and \"hari tu\" mean that entry and its date, not today, so do not ask which day they mean. Use specific details and do not ask them to repeat it. Do not bring in other entries or chats unless asked. The student can already see the entry, so name it naturally and never write a [Journal: ...] tag for it. An entry shows how they felt on its date, not how they feel now.";
  let room = maxTokens * 4 - header.length - missing.length;
  const blocks: string[] = [];
  for (const entry of entries) {
    const label = `- "${entry.title.slice(0, 120)}", written ${journalDay(entry.timestamp)}, mood: ${entry.mood}\n  `;
    if (room < label.length + 80) break;
    const note = journalNote(entry) || "No words were written, only the mood.";
    const available = room - label.length;
    const block = label + (note.length > available ? `${note.slice(0, available - 1)}…` : note);
    blocks.push(block);
    room -= block.length;
  }
  return [header, ...blocks, missing].filter(Boolean).join("\n");
}
