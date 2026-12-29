// The steps of the star guide. The student moves with Next and Back, or by doing
// the real thing in the app. The tour never moves on by itself.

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

/** Pop-ups the guide can explain from inside. */
export const GUIDE_DIALOGS = {
  picker: '[aria-labelledby="journal-picker-title"]',
  personal: '[aria-labelledby="personalization-title"]',
  diary: '[aria-labelledby="mood-modal-title"]:has(#entry-description)',
  notebook: '[aria-labelledby="folder-modal-title"]',
  behind: ".mq-dialog[open]",
  peek: '[aria-labelledby="journal-peek-title"]',
  view: '[aria-labelledby="mood-modal-title"]:not(:has(#entry-description))',
};
export type GuideDialog = keyof typeof GUIDE_DIALOGS;

/** One short guide for each page, each with its own character. */
export const GUIDES = [
  { id: "chat", path: "/chat", name: "Proxima", art: "", invite: "Hai! Saya **Proxima**. Nak saya tunjuk **cara guna chat ni**? Sekejap saja." },
  { id: "journal", path: "/journal", name: "Nota", art: "journal", invite: "Hai! Saya **Nota**. Saya jaga halaman **Journal**. Nak tengok sekejap?" },
  { id: "memories", path: "/memories", name: "Klik", art: "memories", invite: "Hai! Saya **Klik**. Saya jaga **Memories**. Nak tengok sekejap?" },
  { id: "analysis", path: "/moodanalysis", name: "Awan", art: "analysis", invite: "Hai! Saya **Awan**. Saya jaga **Mood analysis**. Nak tengok sekejap?" },
  { id: "ideas", path: "/ideaboard", name: "Lampu", art: "ideas", invite: "Hai! Saya **Lampu**. Saya jaga **Idea Board**. Nak tengok sekejap?" },
] as const;
export type GuideTopic = (typeof GUIDES)[number]["id"];

export type GuidePose = "wave" | "point" | "think" | "cheer" | "bye" | "read" | "write" | "search" | "heart" | "care" | "idea" | "chart" | "listen" | "shrug";

export type GuideStep = {
  id: string;
  topic: GuideTopic;
  /** How the star stands while it says this. */
  pose?: GuidePose;
  /** Words between ** are the important ones, shown in bold purple. */
  say: string;
  /** Said once the student has done it. */
  cheer?: string;
  /** What to point at. The first selector with a visible match is used. */
  target?: string[];
  /** What the drawn mouse goes to inside the target, when only a part of it is for pressing. */
  hand?: string;
  /** The drawn mouse rests on the target, and the target shows its hover look. */
  hover?: boolean;
  /** The page this step belongs to. The guide opens it when needed. */
  on?: string;
  /** The pop-up this step explains from inside. */
  inside?: GuideDialog;
  /** Pressed for the student, in order of preference, when Next or Back leads here and the target is not showing. */
  press?: string[];
  /** Done when the student reaches this page. */
  path?: string;
  /** Done when this appears on the page. */
  appears?: string;
  /** Done when the target has been on the page and is gone again. */
  leaves?: boolean;
  /** Done when the app reports that Proxima answered. */
  answered?: boolean;
  /** Passed over when the target is not there, because it is not always offered. */
  optional?: boolean;
  /** A question the guide can write in the message box for the student. */
  example?: string;
};

const guide = (name: string) => `[data-guide="${name}"]`;
const MENU = '[aria-label="Open conversation history"]';
const openPicker = ['[data-guide="composer"] [aria-label="Talk about a journal entry"]'];

// A few tips only: students said a long tour was too much.
export const GUIDE_STEPS: GuideStep[] = [
  { id: "hello", topic: "chat", on: "/chat", pose: "wave", say: "Saya **kawan AI** awak. Saya **bukan manusia atau kaunselor**, jadi jawapan saya **boleh salah**." },
  { id: "mood", topic: "chat", pose: "heart", on: "/chat", appears: '[data-guide="moods"] [aria-pressed="true"]', press: [guide("new-chat"), MENU], hand: "button", target: [guide("moods")], say: "**Pilih mood** awak. Bila hantar mesej, mood **disimpan** dan nampak dalam Journal.", cheer: "Terima kasih sebab beritahu!" },
  { id: "send", topic: "chat", pose: "write", on: "/chat", answered: true, target: [guide("composer")], say: "**Tulis cerita awak**, lepas tu tekan **butang bulat ↑**.", cheer: "Bagus! Macam itulah cara **berbual dengan saya**." },
  { id: "attach", topic: "chat", pose: "read", on: "/chat", target: openPicker, say: "**Diari dalam chat**: tekan **Journal**, pilih satu diari. Saya baca dan **petik ayat awak** bawah jawapan." },
  { id: "save-chat", topic: "chat", pose: "write", on: "/chat", target: [guide("save-chat")], say: "Cerita dalam chat boleh jadi **diari**. Tekan **Save to journal** di atas, baca dulu, baru simpan." },
  { id: "memory", topic: "chat", pose: "idea", on: "/chat", target: [guide("settings"), guide("composer")], say: "**Save to memory**: tulis **ingat, saya suka jawapan pendek** dan saya akan ingat. Di **Settings** ada **ringkasan memori** dan **My details** awak." },
  { id: "safety", topic: "chat", pose: "care", on: "/chat", target: [guide("safety")], say: "Kalau AI kesan awak **dalam bahaya**, kaunselor boleh dapat amaran. Kecemasan? Telefon **999** atau Talian Kasih **15999**." },

  { id: "diary", topic: "journal", on: "/journal", target: [guide("diary-add"), guide("day-card")], say: "Nak tulis? Tekan **+** atau **Write a diary** pada hari ini, **pilih mood**, lepas tu tulis." },
  { id: "entries", topic: "journal", on: "/journal", target: [guide("entries")], say: "Setiap muka ialah **satu hari**. Tekan untuk baca. Muka **bergaris putus-putus** maksudnya mood saja." },
  { id: "mood-line", topic: "journal", on: "/journal", target: [guide("mood-line")], say: "Garisan **naik** bila happy, **turun** bila sad. Mood sama, garisan **rata**." },
  { id: "entry-search", topic: "journal", on: "/journal", target: [guide("entry-search")], say: "**Cari diari lama** di sini." },

  { id: "memories", topic: "memories", on: "/memories", say: "Diari lama awak **datang balik** di sini, contohnya selepas **seminggu** atau **sebulan**." },
  { id: "throwback", topic: "memories", on: "/memories", optional: true, target: [guide("throwback")], say: "**Read all of it** untuk baca penuh, **Chat about this** untuk borak." },
  { id: "look-back", topic: "memories", on: "/memories", optional: true, hand: "button", target: [guide("look-back")], say: "Nak tengok **lebih banyak**? Tekan satu folder." },

  { id: "week-bars", topic: "analysis", on: "/moodanalysis", target: [guide("week-bars")], say: "Ini **mood minggu ni**, termasuk mood dari chat. **Tekan hari** untuk baca diarinya." },
  { id: "mood-period", topic: "analysis", on: "/moodanalysis", target: [guide("mood-period")], hand: 'button[aria-pressed="false"]', say: "Tukar jangka masa di sini: **4 atau 12 minggu**." },
  { id: "mood-pattern", topic: "analysis", on: "/moodanalysis", optional: true, hover: true, target: [guide("mood-pattern")], say: "Kad ni tunjuk **corak** awak. Ia **bukan diagnosis**." },
  { id: "mood-write", topic: "analysis", on: "/moodanalysis", optional: true, target: [guide("mood-write")], say: "Belum tulis hari ini? Tekan **Write today**." },

  { id: "notebook", topic: "ideas", on: "/ideaboard", optional: true, target: [".ib-choices button", guide("new-notebook")], say: "Tekan **+** untuk buat folder **idea** atau **to-do**." },
  { id: "folder-open", topic: "ideas", on: "/ideaboard", optional: true, target: [guide("folder-journal"), guide("folder-todo"), guide("board-empty")], say: "**Tekan folder** untuk buka. Dalamnya, **New Note** tambah idea, dan **kotak** untuk tugas yang siap." },
  { id: "idea-search", topic: "ideas", on: "/ideaboard", optional: true, target: [guide("idea-search")], say: "**Cari** folder, idea atau tugas di sini." },
];

/** The guide of a page, and where its tips start and end. */
export const guideFor = (path: string) => GUIDES.find((item) => item.path === path);
export const stepsOf = (topic: GuideTopic) => {
  const first = GUIDE_STEPS.findIndex((step) => step.topic === topic);
  return { first, last: GUIDE_STEPS.findLastIndex((step) => step.topic === topic), count: GUIDE_STEPS.filter((step) => step.topic === topic).length };
};
export const GUIDE_PATHS: string[] = GUIDES.map((item) => item.path);

/**
 * Going forward, passes over steps already done and offers that are not there.
 * Going back, passes over "open this page" steps, since the guide opens pages itself.
 */
export function nextGuideStep(from: number, direction: 1 | -1, skip: (step: GuideStep) => boolean) {
  let index = from;
  while (index > 0 && index < GUIDE_STEPS.length && direction === -1 && (GUIDE_STEPS[index].path || skip(GUIDE_STEPS[index]))) index -= 1;
  while (index < GUIDE_STEPS.length && direction === 1 && skip(GUIDE_STEPS[index])) index += 1;
  return Math.max(0, index);
}

export const firstStepInside = (dialog: GuideDialog) => GUIDE_STEPS.findIndex((step) => step.inside === dialog);
export const lastStepInside = (dialog: GuideDialog) => GUIDE_STEPS.findLastIndex((step) => step.inside === dialog);

const FILL_EVENT = "jomluah:guide-example";
/** Writes an example question in the message box. The student still sends it. */
export const fillExample = (text: string) => window.dispatchEvent(new CustomEvent(FILL_EVENT, { detail: text }));
export const onFillExample = (listener: (text: string) => void) => {
  const handler = (event: Event) => listener((event as CustomEvent<string>).detail);
  window.addEventListener(FILL_EVENT, handler);
  return () => window.removeEventListener(FILL_EVENT, handler);
};

export type Box = { left: number; top: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

type Size = { width: number; height: number };
export type Point = { x: number; y: number };
/** `star` is the middle of the star. The bubble goes on whichever side has room. */
export type GuidePlace = { left: number; top: number; mirrored: boolean };

export const hides = (place: { left: number; top: number }, size: Size, target: Box | null) => target
  ? overlap({ ...place, ...size }, { left: target.left - 14, top: target.top - 14, width: target.width + 28, height: target.height + 28 })
  : 0;

/** Puts the guide in the corner that hides the least of what it points at. */
export function placeGuide(size: Size, view: Size, target: Box | null, inDialog = false, alsoClear: Box | null = null): GuidePlace {
  const phone = view.width < 1024;
  const gap = phone ? 12 : 24;
  const right = Math.max(gap, view.width - size.width - gap);
  const bottom = Math.max(gap, view.height - size.height - (phone && !inDialog ? 100 : gap));
  const left = phone || inDialog ? gap : 304;
  const corners = [{ left: right, top: bottom }, { left: right, top: gap }, { left, top: bottom }, { left, top: gap }];
  const best = corners.map((corner) => ({ corner, hidden: hides(corner, size, target) + hides(corner, size, alsoClear) }))
    .reduce((found, item) => (item.hidden < found.hidden ? item : found)).corner;
  return { ...best, mirrored: false };
}

/** Where the guide goes when the student has dragged the star to a spot. */
export function placeAtStar(star: Point, size: Size, starSize: Size, view: Size): GuidePlace {
  const mirrored = star.x < view.width / 2;
  const left = mirrored ? star.x - starSize.width / 2 : star.x - size.width + starSize.width / 2;
  const top = star.y - size.height + starSize.height / 2;
  const clamp = (value: number, max: number) => Math.round(Math.min(Math.max(8, value), Math.max(8, max)));
  return { left: clamp(left, view.width - size.width - 8), top: clamp(top, view.height - size.height - 8), mirrored };
}
