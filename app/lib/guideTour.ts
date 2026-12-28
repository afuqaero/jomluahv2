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

export const GUIDE_TOPICS = [
  { id: "hello", title: "Kenali Proxima" },
  { id: "chat", title: "Berbual" },
  { id: "attach", title: "Diari dalam chat" },
  { id: "personal", title: "Settings" },
  { id: "safety", title: "Keselamatan" },
  { id: "journal", title: "Diari" },
  { id: "memories", title: "Memories" },
  { id: "analysis", title: "Mood analysis" },
  { id: "ideas", title: "Idea Board" },
] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number]["id"];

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

const tab = (path: string) => [`nav a[href="${path}"]`];
const guide = (name: string) => `[data-guide="${name}"]`;
const MENU = '[aria-label="Open conversation history"]';
const EXPAND = '[aria-label="Expand conversation sidebar"]';
const openPersonal = [guide("settings"), EXPAND, MENU];
const openPicker = ['[data-guide="composer"] [aria-label="Talk about a journal entry"]'];
const openDiary = [guide("diary-add")];
const openNotebook = [guide("add-ideas"), guide("new-notebook")];
const BACK = guide("all-notebooks");
// Opens a notebook of the right kind, going back to the list first when needed.
const openIdeas = [`${guide("folder-journal")} .ib-open`, BACK];
const openAny = [`${guide("folder-journal")} .ib-open`, `${guide("folder-todo")} .ib-open`];
const openTasks = [`${guide("folder-todo")} .ib-open`, BACK];
const openBehind = [guide("mood-common"), guide("mood-pattern")];
const openPeek = [guide("read-entry")];
const openView = [guide("entry-open")];

export const GUIDE_STEPS: GuideStep[] = [
  { id: "hello", topic: "hello", on: "/chat", pose: "wave", say: "Hai! Nama saya **Proxima**. Saya **kawan AI** awak dalam JomLuah. Saya dicipta oleh **feeqazmir** untuk pelajar UTHM yang perlukan tempat meluah." },
  { id: "can", topic: "hello", on: "/chat", pose: "listen", say: "Saya boleh **dengar cerita awak**, bantu awak **susun fikiran**, dan **ingat** perkara yang awak suruh saya ingat. Awak boleh tulis dalam **Bahasa Melayu atau English**." },
  { id: "cannot", topic: "hello", on: "/chat", pose: "shrug", say: "Tapi saya **AI, bukan manusia**. Saya **bukan doktor atau kaunselor**. Saya tak boleh beritahu awak sakit apa, dan kadang-kadang jawapan saya **boleh salah**." },
  { id: "controls", topic: "hello", on: "/chat", pose: "point", say: "Cara guna panduan ini: **Seterusnya** dan **Kembali** untuk bergerak. Tekan **nama topik** di atas untuk lompat. Tekan **−** untuk kecilkan, **X** untuk tutup, atau **tarik saya** ke tepi." },
  { id: "chat", topic: "chat", path: "/chat", target: tab("/chat"), say: "Jom kita mula borak. Tekan **Companion AI**.", cheer: "Bagus! Kat sini awak boleh cerita **apa saja**." },
  { id: "new-chat", topic: "chat", on: "/chat", optional: true, appears: guide("moods"), target: [guide("new-chat")], say: "Nak mula perbualan baru? Tekan **New chat** bila-bila masa.", cheer: "Bagus! Setiap cerita boleh ada chat sendiri." },
  { id: "mood", topic: "chat", pose: "heart", on: "/chat", appears: '[data-guide="moods"] [aria-pressed="true"]', press: [guide("new-chat"), MENU], hand: "button", target: [guide("moods")], say: "Apa perasaan awak sekarang? Pilih satu. Bila awak hantar mesej, JomLuah **simpan mood awak hari ini**.", cheer: "Terima kasih sebab beritahu!" },
  { id: "send", topic: "chat", pose: "write", on: "/chat", answered: true, target: [guide("composer")], say: "Sekarang **tulis sebabnya** di sini. Lepas itu tekan **butang bulat ↑** untuk hantar.", cheer: "Bagus! Macam itulah cara **berbual dengan saya**." },
  { id: "mood-saved", topic: "chat", pose: "heart", on: "/chat", optional: true, target: [guide("mood-saved")], say: "**Hanya mood** yang disimpan, **belum jadi diari**. Mood ni pun nampak dalam **Journal**. Nak jadikan diari? Tekan **Add to journal**. Kaunselor nampak mood ini, **bukan mesej awak**. Tersilap? Tekan **Undo**." },
  { id: "keep", topic: "chat", pose: "read", on: "/chat", leaves: true, optional: true, hand: guide("keep-save"), target: ["[data-journal-card]"], say: "Nak simpan cerita tadi dalam diari? Tekan **Save to journal**, atau **Not now** kalau tak nak.", cheer: "Bagus! **Awak yang pilih** apa yang disimpan." },
  { id: "reply-tools", topic: "chat", pose: "point", on: "/chat", optional: true, target: [guide("reply-tools")], say: "Di bawah setiap jawapan, awak boleh **salin**, beritahu jawapan itu **bagus atau tidak**, atau **balas** ayat itu." },
  { id: "scroll", topic: "chat", pose: "point", on: "/chat", optional: true, hand: "button", target: [guide("scroll-buttons")], say: "Chat dah panjang? Tekan **anak panah ↑** untuk terus ke mesej pertama, atau **↓** untuk ke mesej paling baru. Halaman Journal, Memories, Mood analysis dan Idea Board **pun ada**." },
  { id: "topic-map", topic: "chat", pose: "search", on: "/chat", optional: true, hover: true, target: [guide("topic-map")], say: "Di komputer, **garis kecil** ini ialah topik yang awak dah tanya. **Halakan mouse** untuk baca, **tekan** untuk lompat ke situ." },
  { id: "save-chat", topic: "chat", pose: "write", on: "/chat", optional: true, target: [guide("save-chat")], say: "Nak simpan cerita dalam diari? Tekan sini **bila-bila masa**. AI akan **tulis chat ini jadi diari**, guna ayat awak sendiri. Awak **baca dulu** sebelum simpan. Kalau awak dah cerita agak panjang, saya pun akan **tawarkan, sekali saja**." },
  { id: "history", topic: "chat", pose: "think", on: "/chat", target: ["[data-chat-list]"], press: [EXPAND, MENU], say: "Semua **chat lama** ada di sini. Awak boleh cari, **pin**, tukar nama atau padam. Tekan **Pinned** atau **Recent** untuk lipat senarai." },

  { id: "attach", topic: "attach", pose: "read", on: "/chat", target: openPicker, say: "Saya boleh **baca diari awak** dan borak pasal diari itu. Tekan **Journal**." },
  { id: "picker-search", topic: "attach", pose: "search", on: "/chat", inside: "picker", press: openPicker, target: ['[aria-label="Search your journal"]'], say: "Banyak diari? **Cari di sini** guna tajuk, perkataan, mood atau tarikh." },
  { id: "picker-pick", topic: "attach", pose: "read", on: "/chat", inside: "picker", press: openPicker, hand: "button", target: [guide("picker-list")], say: "Sekarang **pilih satu diari**. Saya akan baca diari itu dan **sambung cerita** dari situ.", cheer: "Bagus! Nak borak pasal hari lain? **Pilih diari lain** bila-bila masa." },
  { id: "read-entry", topic: "attach", pose: "read", on: "/chat", optional: true, target: [guide("read-entry")], say: "Lupa apa yang awak tulis? **Tekan kad diari** ini (**Tap to read**). Tak payah pergi ke halaman Journal." },
  { id: "peek", topic: "attach", pose: "read", on: "/chat", inside: "peek", press: openPeek, optional: true, target: [guide("peek-body")], say: "Ini **diari penuh awak**, termasuk tag dan gambar. Tekan **X** untuk balik ke chat.", cheer: "Bagus! Kad diari pada **mesej yang dah dihantar** pun boleh ditekan macam ni." },
  { id: "ask-entry", topic: "attach", pose: "listen", on: "/chat", answered: true, optional: true, target: [guide("attached")], say: "Diari awak dah ada di sini. Tanya pasal hari itu, lepas tu tekan **butang bulat ↑** untuk hantar. Saya tahu awak maksudkan **diari ini**.", example: "Apa yang jadi hari tu? Boleh kita borak pasal ini?", cheer: "Bagus! Awak boleh terus tanya pasal diari itu." },
  { id: "rag", topic: "attach", pose: "search", on: "/chat", answered: true, target: [guide("composer")], say: "Tak ingat diari yang mana? Tanya saja. Saya akan **cari diari lama yang paling dekat** dengan soalan awak, dan jawab guna diari itu. Cara ini dipanggil **RAG**.", example: "Cari dalam diari saya, apa yang pernah buat saya gembira?", cheer: "Bagus! Kalau jumpa, **petikan diari** yang saya guna ada di bawah jawapan." },
  { id: "quote-cards", topic: "attach", pose: "read", on: "/chat", optional: true, target: [guide("sources")], say: "Nampak **nombor kecil** dalam jawapan saya? Nombor tu sama dengan **kad From your journal** di bawah. Kad tu petikan **ayat awak sendiri**. Kalau panjang, tekan **Read all**." },
  { id: "quote-talk", topic: "attach", pose: "listen", on: "/chat", optional: true, target: [guide("source-talk")], say: "Nak sambung borak pasal hari tu? Tekan **Talk about this entry**. Diari tu akan masuk ke kotak mesej, lepas tu awak **tulis soalan** dan hantar." },

  { id: "counsellor", topic: "personal", pose: "care", on: "/chat", optional: true, press: [EXPAND, MENU], target: [guide("counsellor")], say: "Ini nama **kaunselor awak** di UTHM. Mereka boleh nampak **mood** dan **maklumat awak**, tapi **bukan chat atau diari**." },
  { id: "personal", topic: "personal", pose: "heart", on: "/chat", target: openPersonal, say: "Nak ubah **maklumat awak** atau **apa yang saya ingat**? Semuanya di sini. Tekan **Settings**." },
  { id: "contact-details", topic: "personal", pose: "write", on: "/chat", inside: "personal", press: [guide("tab-details"), ...openPersonal], target: [guide("contact-details")], say: "**My details**: nama penuh, fakulti, nombor telefon dan **penjaga awak**. Hanya **kaunselor awak** boleh nampak. Saya tak baca bahagian ini. Kalau masih kosong, **isi di sini**, lepas tu tekan **Save my details**." },
  { id: "about", topic: "personal", pose: "write", on: "/chat", inside: "personal", press: [guide("tab-about"), ...openPersonal], target: [guide("about-fields")], say: "**About you** pula untuk saya: nama panggilan, umur, kursus dan lain-lain. Saya guna ini supaya jawapan saya **sesuai dengan awak**. Awak boleh tukar atau kosongkan." },
  { id: "style", topic: "personal", pose: "listen", on: "/chat", inside: "personal", press: [guide("tab-style"), ...openPersonal], target: [guide("style-field")], say: "Beritahu saya **cara awak nak saya jawab**. Contohnya: jawab pendek, guna Bahasa Melayu, jangan terus bagi nasihat." },
  { id: "memory-switch", topic: "personal", pose: "think", on: "/chat", inside: "personal", press: [guide("tab-style"), ...openPersonal], target: [guide("memory-switch")], say: "Suis ini untuk **ingatan saya**. Kalau buka, saya boleh guna ingatan dan chat terbaru awak. Tak selesa? **Tutup saja.**" },
  { id: "saved-memories", topic: "personal", pose: "idea", on: "/chat", inside: "personal", press: [guide("tab-memories"), ...openPersonal], target: [guide("saved-memories")], say: "Semua yang **saya ingat** ada di sini. Awak boleh cari, tambah atau **padam**. Dalam chat pun boleh, tulis: **ingat, saya suka jawapan pendek**.", cheer: "Bagus! **Awak yang kawal** apa yang saya ingat." },

  { id: "safety", topic: "safety", pose: "care", on: "/chat", target: [guide("safety")], say: "Ini penting. Kalau AI kesan awak mungkin **dalam bahaya**, kaunselor awak boleh dapat **amaran** dan mungkin **telefon awak atau penjaga**. Mesej dan diari awak **tidak dihantar**." },
  { id: "emergency", topic: "safety", pose: "care", on: "/chat", target: [guide("safety")], say: "Tapi amaran itu **boleh lambat atau terlepas**. Kalau kecemasan, terus telefon **999**. Nak bercakap dengan orang? Telefon **Talian Kasih 15999**." },
  { id: "logout", topic: "safety", pose: "bye", on: "/chat", optional: true, press: [EXPAND, MENU], target: [guide("logout")], say: "Guna komputer orang lain? Tekan **Logout** bila dah habis. Kalau **5 minit** tak buat apa-apa, JomLuah **logout sendiri**." },

  { id: "journal", topic: "journal", pose: "read", path: "/journal", target: tab("/journal"), say: "Sekarang kita tengok **diari awak**. Tekan **Journal**.", cheer: "Bagus! Ini tempat awak **tulis diari**." },
  { id: "diary", topic: "journal", pose: "heart", on: "/journal", target: [guide("diary-add")], say: "Tekan **+** untuk buka muka surat baru." },
  { id: "diary-mood", topic: "journal", pose: "heart", on: "/journal", inside: "diary", press: openDiary, hand: "button", target: [guide("diary-moods")], say: "**Pilih mood** awak hari ini dulu." },
  { id: "diary-write", topic: "journal", pose: "write", on: "/journal", inside: "diary", press: openDiary, target: ["#entry-description"], say: "**Tulis apa yang jadi** di sini. Sikit pun tak apa. Tajuk di atas tu kalau awak nak saja." },
  { id: "diary-date", topic: "journal", on: "/journal", inside: "diary", press: openDiary, target: [guide("diary-date")], say: "Lupa tulis semalam? **Tukar tarikh dan masa** di sini." },
  { id: "diary-tags", topic: "journal", on: "/journal", inside: "diary", press: openDiary, target: [guide("diary-tags")], say: "Ada rasa lain juga? **Pilih tag** yang sesuai, atau tulis tag sendiri." },
  { id: "diary-photos", topic: "journal", pose: "heart", on: "/journal", inside: "diary", press: openDiary, target: [guide("diary-photos")], say: "Awak boleh **tambah gambar** untuk simpan kenangan." },
  { id: "diary-save", topic: "journal", on: "/journal", inside: "diary", press: openDiary, target: [guide("diary-save")], say: "**Save Mood** untuk simpan. **Chat with AI** untuk simpan dan terus borak dengan saya. Tak nak simpan? Tekan **Seterusnya**.", cheer: "Bagus! Senang, kan?" },
  { id: "entries", topic: "journal", pose: "search", on: "/journal", target: [guide("entries")], say: "Ini **laluan mood** awak. Setiap muka ialah satu hari, dan **Today** ialah hari ini. **Tekan muka** untuk tengok diarinya. Muka **bergaris putus-putus** maksudnya mood saja, belum ada diari." },
  { id: "mood-line", topic: "journal", pose: "chart", on: "/journal", target: [guide("mood-line")], say: "Garisan ini **ikut mood diari** awak. **Happy** (kuning) garisan naik, **Sad** (ungu) garisan turun. Kalau mood sama, contohnya **Good** (hijau) berturut-turut, garisan jadi **rata**. Hari tak tulis cuma disambung." },
  { id: "day-card", topic: "journal", pose: "read", on: "/journal", optional: true, target: [guide("day-card")], say: "Diari hari yang awak pilih keluar di sini. **Anak panah** kiri kanan lompat ke diari lain, **Chat about this** terus borak, dan **Write another** tambah diari lagi." },
  { id: "open-entry", topic: "journal", pose: "point", on: "/journal", optional: true, target: [guide("entry-open")], say: "Nak baca penuh atau ubah? Tekan **Open**." },
  { id: "view-tools", topic: "journal", pose: "write", on: "/journal", inside: "view", press: openView, optional: true, target: [guide("view-tools")], say: "Di atas ni: **pensel** untuk ubah diari, **tong sampah** untuk padam (saya akan tanya dulu), dan **X** untuk tutup." },
  { id: "view-chat", topic: "journal", pose: "listen", on: "/journal", inside: "view", press: openView, optional: true, target: [guide("view-chat")], say: "Tekan **Chat with AI** kalau nak borak dengan saya pasal diari ini. Kalau tak, tekan **Seterusnya**." },
  { id: "months", topic: "journal", pose: "point", on: "/journal", target: [guide("months")], hand: "button", say: "Nak tengok **bulan lepas**? Tekan anak panah ni. Nama bulan ada di sebelah kiri." },
  { id: "entry-search", topic: "journal", pose: "search", on: "/journal", target: [guide("entry-search")], say: "Cari diari lama di sini guna **tajuk, perkataan atau tag**. Tekan hasil carian untuk buka." },

  { id: "memories", topic: "memories", pose: "read", path: "/memories", target: tab("/memories"), say: "Nak baca semula **cerita lama**? Tekan **Memories**.", cheer: "Bagus! Halaman ini **bawa balik kenangan lama** awak. Nak tulis atau cari diari? Itu di **Journal**." },
  { id: "throwback", topic: "memories", pose: "heart", on: "/memories", optional: true, target: [guide("throwback")], say: "Diari awak **datang balik** di sini, contohnya selepas **sebulan** atau **setahun**. Kalau ada gambar, **gambar awak** keluar dulu." },
  { id: "memory-use", topic: "memories", pose: "listen", on: "/memories", optional: true, target: [guide("throwback")], say: "**Read all of it** buka cerita penuh, dan **Chat about this** terus borak pasal hari tu. **You then** banding mood dulu dengan diari terbaru. Hari yang berat disorok sampai awak tekan **Show me**." },
  { id: "memory-wait", topic: "memories", pose: "idea", on: "/memories", optional: true, target: [guide("memory-wait")], say: "Belum ada kenangan. Diari awak akan **datang balik** selepas **seminggu**, **sebulan**, **3 bulan**, **6 bulan** dan setiap **tahun**." },
  { id: "look-back", topic: "memories", pose: "read", on: "/memories", optional: true, target: [guide("look-back")], hand: "button", say: "Nak tengok lebih banyak? Pilih **tahun ini**, **bulan lepas** atau **bulan ini**. Kalau ada diari **tahun lama**, ia pun keluar. **Tekan folder**, lepas tu tekan mana-mana diari untuk baca." },

  { id: "analysis", topic: "analysis", pose: "chart", path: "/moodanalysis", target: tab("/moodanalysis"), say: "Nak faham **corak mood** awak? Tekan **Mood analysis**.", cheer: "Bagus! Halaman ini guna **mood dari diari awak**." },
  { id: "mood-fact", topic: "analysis", pose: "idea", on: "/moodanalysis", optional: true, target: [guide("mood-fact")], say: "Kad ni kongsi satu **fakta ringkas** pasal kesihatan mental. Ia **bertukar setiap 12 jam**, jadi singgah lagi nanti." },
  { id: "week-bars", topic: "analysis", pose: "chart", on: "/moodanalysis", target: [guide("week-bars")], say: "Setiap **tabung** ialah satu hari dalam minggu ni. **Warna dan tinggi** ikut mood awak, dan yang **bergaris kuning** tu hari ini. Tekan hari yang ada diari untuk **baca**. Kalau hari tu kosong, tekan **Write one** kalau nak tulis." },
  { id: "mood-period", topic: "analysis", pose: "point", on: "/moodanalysis", target: [guide("mood-period")], hand: 'button[aria-pressed="false"]', say: "Nak tengok jangka masa lain? Tekan **4 weeks** atau **12 weeks**. Semua kad akan **ikut berubah**." },
  { id: "mood-common", topic: "analysis", pose: "chart", on: "/moodanalysis", optional: true, target: [guide("mood-common")], say: "Kad besar ini tunjuk **mood yang paling kerap**. **Tekan kad** untuk tengok diari di sebaliknya." },
  { id: "mood-behind", topic: "analysis", pose: "read", on: "/moodanalysis", inside: "behind", press: openBehind, optional: true, target: [guide("mood-entry")], say: "Ini **diari di sebalik corak tu**. Tekan satu untuk baca balik, atau tekan **X** untuk tutup.", cheer: "Bagus! Senang nak tahu **kenapa** corak tu muncul." },
  { id: "mood-pattern", topic: "analysis", pose: "idea", on: "/moodanalysis", optional: true, hover: true, target: [guide("mood-pattern")], say: "Kad berwarna ni tunjuk **corak**: apa yang angkat awak, hari paling ringan, apa yang terasa berat dan masa paling selesa. Perlu **sekurang-kurangnya 3 diari**, dan ini **bukan diagnosis**." },
  { id: "mood-stats", topic: "analysis", pose: "chart", on: "/moodanalysis", target: [guide("mood-stats")], say: "Di sini awak nampak **berapa hari** awak menulis, **berapa hari berturut-turut**, dan jumlah perkataan." },
  { id: "mood-write", topic: "analysis", pose: "write", on: "/moodanalysis", optional: true, target: [guide("mood-write")], say: "Belum tulis hari ini? Tekan **Write today** dan terus tulis dari sini." },

  { id: "ideas", topic: "ideas", pose: "idea", path: "/ideaboard", target: tab("/ideaboard"), say: "Yang terakhir! Tekan **Idea Board**.", cheer: "Bagus! Ini tempat simpan **idea dan tugas**." },
  { id: "idea-filters", topic: "ideas", pose: "idea", on: "/ideaboard", press: [BACK], optional: true, target: [guide("idea-filters")], say: "Ada dua jenis folder: **Ideas** untuk catatan, dan **To-dos** untuk kerja yang perlu dibuat. Tekan untuk tapis." },
  { id: "idea-search", topic: "ideas", pose: "search", on: "/ideaboard", press: [BACK], optional: true, target: [guide("idea-search")], say: "Cari apa saja di sini. Saya akan jumpa **nama folder**, **idea** dan **tugas** di dalamnya." },
  { id: "notebook", topic: "ideas", on: "/ideaboard", press: [BACK], optional: true, target: [".ib-choices button", guide("new-notebook")], say: "Tekan butang **+** yang besar di **bawah kanan**. Lepas tu pilih **New idea notebook** atau **New to-do list**." },
  { id: "notebook-name", topic: "ideas", pose: "write", on: "/ideaboard", inside: "notebook", press: openNotebook, target: ["#folder-name"], say: "**Beri nama** dan pilih jenis. Lepas itu simpan, atau tekan X kalau nak tengok saja.", cheer: "Bagus! Folder baru awak dah siap." },
  { id: "folder-character", topic: "ideas", pose: "heart", on: "/ideaboard", inside: "notebook", press: openNotebook, optional: true, hand: "button", target: [guide("folder-character")], say: "Setiap folder ada **watak sendiri**. Pilih yang awak suka, dan pilih **warna** juga." },
  { id: "board-empty", topic: "ideas", pose: "read", on: "/ideaboard", press: [BACK], optional: true, target: [guide("board-empty")], say: "Belum ada folder. Bila dah buat satu, **tekan** untuk buka. Di dalamnya, **New Note** tambah idea, **Edit idea** untuk tulis, **anak panah** selak kad, **pensel** tukar nama dan **tong sampah** padam." },
  { id: "folder-open", topic: "ideas", pose: "point", on: "/ideaboard", press: [BACK], optional: true, hover: true, appears: ".ib-inside", target: [guide("folder-journal"), guide("folder-todo")], say: "Di komputer, **halakan mouse** pada folder, kertas di dalam akan **terangkat**. **Tekan** folder untuk buka.", cheer: "Bagus! Inilah isi folder awak." },
  { id: "book-bar", topic: "ideas", pose: "point", on: "/ideaboard", press: openAny, optional: true, target: [".ib-bar"], say: "Di atas, **All notebooks** bawa awak balik. **Tong sampah** padam seluruh folder, saya akan tanya dulu. **Pensel** di sebelah nama folder untuk tukar nama." },
  { id: "new-note", topic: "ideas", pose: "idea", on: "/ideaboard", press: openIdeas, optional: true, target: [guide("new-note")], say: "Ada idea baru? Tekan **New Note**. Tulis tajuk atau isi, lepas tu simpan. Idea tu jadi **kad**: boleh **Edit idea**, tukar tajuk, selak atau padam." },
  { id: "idea-flip", topic: "ideas", pose: "read", on: "/ideaboard", press: openIdeas, optional: true, hand: "button:last-child", target: [guide("idea-flip"), guide("idea-card")], say: "Idea awak jadi **kad**. Tekan **anak panah** untuk selak satu demi satu." },
  { id: "idea-rename", topic: "ideas", pose: "write", on: "/ideaboard", press: openIdeas, optional: true, target: [`${guide("idea-card")} .ib-rename input`, `${guide("idea-card")} [aria-label^="Rename idea"]`], say: "**Tajuk idea** pun boleh ditukar. Tekan **pensel** di sebelah tajuk." },
  { id: "idea-edit", topic: "ideas", pose: "write", on: "/ideaboard", press: openIdeas, optional: true, target: [guide("idea-edit")], say: "Tekan **Edit idea** untuk tulis panjang. Ikon **tong sampah** untuk padam, dan saya akan tanya dulu." },
  { id: "task-tick", topic: "ideas", pose: "cheer", on: "/ideaboard", press: openTasks, optional: true, hand: ".ib-tick", target: [guide("task-sheet")], say: "Untuk tugas, **tekan kotak** bila dah siap. Nama tugas pun boleh ditukar guna **pensel**. Tekan **Hide done** untuk sorok yang dah siap." },
  { id: "task-add", topic: "ideas", pose: "write", on: "/ideaboard", press: openTasks, optional: true, target: [`${guide("task-add")} input`], say: "Taip tugas baru di sini, lepas tu tekan **+**." },
  { id: "folder-rename", topic: "ideas", pose: "write", on: "/ideaboard", press: [BACK], optional: true, target: [".ib-rename input", '[aria-label^="Rename notebook"]'], say: "Nak tukar nama folder? Tekan **pensel**, taip nama baru, lepas tu tekan **✓**." },
];

const PAGE_NAMES: Record<string, string> = { "/chat": "Companion AI", "/journal": "Journal", "/memories": "Memories", "/moodanalysis": "Mood analysis", "/ideaboard": "Idea Board" };
export const GUIDE_PATHS = Object.keys(PAGE_NAMES);

/** The way back when the student opens another page in the middle of a step. */
export const wayBack = (path: string) => ({
  target: [...tab(path), MENU],
  say: `Awak dah buka halaman lain. Tak apa! Tekan **${PAGE_NAMES[path]}** untuk **sambung panduan**.`,
});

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
