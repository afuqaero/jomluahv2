// The steps of the star guide. Each one waits for the student to do the real
// thing in the app, so the tour never moves on by itself.

export type ChatSignal = "sent" | "answered" | "sensitive" | "failed" | "stopped";
const CHAT_EVENT = "jomluah:chat-signal";
const START_EVENT = "jomluah:start-guide";

/** Companion AI tells the guide what happened to the student's message. */
export const signalChat = (signal: ChatSignal) => window.dispatchEvent(new CustomEvent(CHAT_EVENT, { detail: signal }));
export const onChatSignal = (listener: (signal: ChatSignal) => void) => {
  const handler = (event: Event) => listener((event as CustomEvent<ChatSignal>).detail);
  window.addEventListener(CHAT_EVENT, handler);
  return () => window.removeEventListener(CHAT_EVENT, handler);
};

/** The "Take the tour" button in the sidebar. */
export const startGuide = () => window.dispatchEvent(new Event(START_EVENT));
export const onStartGuide = (listener: () => void) => {
  window.addEventListener(START_EVENT, listener);
  return () => window.removeEventListener(START_EVENT, listener);
};

export type GuideStep = {
  id: string;
  say: string;
  /** Said once the student has done it. */
  cheer: string;
  /** What to point at. The first visible match is used. */
  target: string;
  /** Finished when the student reaches this page. */
  path?: string;
  /** Finished when this appears on the page. */
  appears?: string;
  /** Finished when the target has been on the page and is gone again. */
  leaves?: boolean;
  /** Finished when the app reports that Proxima answered. */
  answered?: boolean;
  /** Skipped if the target does not turn up, because it is not always offered. */
  optional?: boolean;
};

const tab = (path: string) => `nav a[href="${path}"]`;

export const GUIDE_STEPS: GuideStep[] = [
  { id: "chat", path: "/chat", target: tab("/chat"), say: "Jom mula dengan Proxima, kawan AI awak. Tekan Companion AI.", cheer: "Bagus! Kat sini awak boleh cerita apa saja." },
  { id: "new-chat", appears: '[data-guide="moods"]', target: '[data-guide="new-chat"]', say: "Tekan New chat untuk mula perbualan baru.", cheer: "Bagus!" },
  { id: "mood", appears: '[data-guide="moods"] [aria-pressed="true"]', target: '[data-guide="moods"]', say: "Apa perasaan awak sekarang? Pilih satu. Pilihan ini akan disimpan sebagai mood awak hari ini.", cheer: "Terima kasih sebab beritahu!" },
  { id: "send", answered: true, target: '[data-guide="composer"]', say: "Sekarang tulis sebabnya di sini. Lepas itu tekan anak panah untuk hantar.", cheer: "Bagus! Macam itulah cara berbual dengan Proxima." },
  { id: "keep", leaves: true, optional: true, target: "[data-journal-card]", say: "Nak simpan cerita tadi dalam diari? Tekan Save to journal, atau Not now kalau tak nak.", cheer: "Bagus! Awak yang pilih." },
  { id: "journal", path: "/journal", target: tab("/journal"), say: "Sekarang kita tengok diari awak. Tekan Journal.", cheer: "Bagus! Ini tempat awak tulis diari." },
  { id: "diary", leaves: true, target: "#mood-modal-title", say: "Tekan satu mood untuk buka diari. Tulis sikit dan simpan, atau tutup saja lepas tengok.", cheer: "Bagus! Senang, kan?" },
  { id: "memories", path: "/memories", target: tab("/memories"), say: "Nak baca semula cerita lama? Tekan Memories.", cheer: "Bagus! Semua diari lama awak ada di sini." },
  { id: "analysis", path: "/moodanalysis", target: tab("/moodanalysis"), say: "Nak tahu mood awak minggu ini? Tekan Mood analysis.", cheer: "Bagus! Graf ini tunjuk mood dari diari awak." },
  { id: "ideas", path: "/ideaboard", target: tab("/ideaboard"), say: "Yang terakhir! Tekan Idea Board.", cheer: "Bagus! Simpan nota dan senarai tugas di sini." },
];

export const GUIDE_PATHS = ["/chat", "/journal", "/memories", "/moodanalysis", "/ideaboard"];

/** Steps the student has already done when the tour reaches them are passed over. */
export function nextGuideStep(from: number, isDone: (step: GuideStep) => boolean) {
  let index = from;
  while (index < GUIDE_STEPS.length && !GUIDE_STEPS[index].leaves && !GUIDE_STEPS[index].answered && isDone(GUIDE_STEPS[index])) index += 1;
  return index;
}

export type Box = { left: number; top: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

/** Puts the guide in the corner that hides the least of what it points at. */
export function placeGuide(size: { width: number; height: number }, view: { width: number; height: number }, target: Box | null) {
  const phone = view.width < 1024;
  const gap = phone ? 12 : 24;
  const right = Math.max(gap, view.width - size.width - gap);
  const bottom = Math.max(gap, view.height - size.height - (phone ? 100 : gap));
  const corners = [{ left: right, top: bottom }, { left: right, top: gap }, { left: phone ? gap : 304, top: bottom }];
  if (!target) return corners[0];
  const padded = { left: target.left - 14, top: target.top - 14, width: target.width + 28, height: target.height + 28 };
  return corners.map((corner) => ({ corner, hidden: overlap({ ...corner, ...size }, padded) }))
    .reduce((best, item) => (item.hidden < best.hidden ? item : best)).corner;
}
