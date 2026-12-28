// Proxima marks each diary entry it found with [Journal: title | YYYY-MM-DD].
// Students see a small number there, and the entry itself quoted under the reply.
export type JournalCitation = { title: string; day: string };

const MARK = /[ \t]*\[Journal:\s*([^\]\n]*\S)\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\]/g;
// The start of a mark at the end of a reply that is still being written.
const UNFINISHED = /[ \t]*\[(?:J(?:o(?:u(?:r(?:n(?:a(?:l(?::[^\]\n]*)?)?)?)?)?)?)?)?$/;
const DAY = 86_400_000;

/** The reply with marks turned into ⟦1⟧, and the entries they stand for. */
export function readJournalCitations(text: string, writing = false): { text: string; sources: JournalCitation[] } {
  const sources: JournalCitation[] = [];
  const marked = text.replace(MARK, (_, title: string, day: string) => {
    let at = sources.findIndex((source) => source.title === title && source.day === day);
    if (at < 0) at = sources.push({ title, day }) - 1;
    return `⟦${at + 1}⟧`;
  // A mark that opens a list item took the space after the bullet with it.
  }).replace(/^([ \t]*(?:[-*+]|\d+\.))(?=⟦)/gm, "$1 ");
  return { text: writing ? marked.replace(UNFINISHED, "") : marked, sources };
}

export const citationDate = (time: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(time));

/** For copying and short previews, where there is no card to look at. */
export function plainJournalCitations(text: string): string {
  return text.replace(MARK, (_, title: string, day: string) => ` (${title}, ${citationDate(`${day}T12:00:00`)})`);
}

/** The student's entry behind a mark. The day in a mark is in UTC, so the day next to it also counts. */
export function findCitedEntry<Entry extends { title: string; timestamp: string }>(source: JournalCitation, entries: Entry[]): Entry | undefined {
  const day = Date.parse(`${source.day}T12:00:00Z`);
  const away = (entry: Entry) => Math.abs(new Date(entry.timestamp).getTime() - day);
  return entries
    .filter((entry) => entry.title.trim() === source.title && away(entry) < 1.5 * DAY)
    .sort((a, b) => away(a) - away(b))[0];
}
