"use client";

import { moodScores, syncMoodOnlyCheckin } from "../lib/syncMoodOnlyCheckin";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDots,
  Check,
  Clock,
  MagnifyingGlass,
  Notebook,
  PencilSimple,
  Sparkle,
} from "@phosphor-icons/react";
import { neon } from "../lib/neonClient";
import { decryptJournalImages, encryptJournalImages, restoreChatEncryptionKey } from "../lib/chatEncryption";
import AppSidebar, { BackgroundDecor, MobileBottomNav, MobileLogoutButton } from "../components/AppSidebar";
import { useAppTheme } from "../components/useAppTheme";
import MoodEntryModal, { type ModalInitialEntry, type MoodEntryPayload, type ModalMood } from "../dashboard/MoodEntryModal";

type MoodName = "Happy" | "Good" | "Okay" | "Sad";
type MoodOption = ModalMood & { name: MoodName; note: string; tint: string; entryTint: string };
type JournalEntry = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; favorite: boolean; images: string[] };
type JournalUser = { id: string };
type DbJournalEntry = { id: string; timestamp: string; title: string; mood: string; excerpt?: string | null; tags?: string[] | null; favorite?: boolean; images?: string[] | null };

const moodAssets: Record<MoodName, string> = {
  Happy: "/assets/companions/mood-happy.png",
  Good: "/assets/companions/mood-good.png",
  Okay: "/assets/companions/mood-neutral.png",
  Sad: "/assets/companions/mood-sad.png",
};

const companionSets: Record<MoodName, string[]> = {
  Happy: ["doodle-celebrating", "doodle-proud", "doodle-waving", "doodle-dancing", "doodle-running"],
  Good: ["doodle-encouraging", "doodle-relieved", "doodle-listening", "doodle-sharing", "doodle-teaching"],
  Okay: ["doodle-thinking", "doodle-confused", "doodle-searching", "doodle-resting", "doodle-explaining"],
  Sad: ["doodle-crying", "doodle-afraid", "doodle-hiding", "doodle-anxious", "doodle-angry"],
};

const moods: MoodOption[] = [
  { name: "Happy", note: "A little sunshine", tint: "bg-[#fff1bd]", entryTint: "bg-[#fff4ce]", color: "bg-amber-100", icon: <MoodAsset mood="Happy" size="card" /> },
  { name: "Good", note: "Steady is enough", tint: "bg-[#d8f3df]", entryTint: "bg-[#e4f7ea]", color: "bg-emerald-100", icon: <MoodAsset mood="Good" size="card" /> },
  { name: "Okay", note: "Taking it slowly", tint: "bg-[#e7f5fb]", entryTint: "bg-[#e2f3fc]", color: "bg-sky-100", icon: <MoodAsset mood="Okay" size="card" /> },
  { name: "Sad", note: "Be gentle today", tint: "bg-[#eadcff]", entryTint: "bg-[#f0e9ff]", color: "bg-indigo-100", icon: <MoodAsset mood="Sad" size="card" /> },
];

const displayDate = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", month: "long", day: "numeric", year: "numeric" }).format(timestamp);
const displayDayDate = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" }).format(timestamp);
const wordCount = (entry: JournalEntry) => `${`${entry.title} ${entry.excerpt}`.trim().split(/\s+/).filter(Boolean).length} words`;

function MoodAsset({ mood, size = "sm", className = "" }: { mood: MoodName; size?: "sm" | "card" | "hero"; className?: string }) {
  const dimensions = size === "hero" ? 148 : size === "card" ? 72 : 48;
  return <Image src={moodAssets[mood]} alt="" width={dimensions} height={dimensions} className={`h-auto w-auto object-contain ${className}`} priority={size === "hero"} />;
}

function CompanionShelf({ mood }: { mood: MoodName }) {
  return (
    <div className="flex items-center gap-2" aria-label={`${mood} mood companion options`}>
      {companionSets[mood].map((name) => (
        <span key={name} className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] border border-white/70 bg-white/75">
          <Image src={`/assets/companions/${name}.png`} alt="" width={34} height={34} className="h-8 w-8 object-contain" />
        </span>
      ))}
    </div>
  );
}

function MoodBuddy({ mood, large = false }: { mood: MoodName; large?: boolean }) {
  return (
    <div className={`relative grid place-items-center rounded-[38%] ${large ? "h-36 w-36" : "h-20 w-20"} ${moods.find((item) => item.name === mood)?.tint ?? "bg-[#e9e8ff]"}`}>
      <MoodAsset mood={mood} size={large ? "hero" : "card"} />
      <span className="absolute -right-2 top-2 h-3 w-3 rounded-full bg-white/90" />
      <span className="absolute -left-3 bottom-5 h-2 w-2 rounded-full bg-white/90" />
    </div>
  );
}

const dayMs = 86400000;
// Malaysia observes UTC+8 year-round.
const malaysiaDay = (timestamp: number) => Math.floor((timestamp + 8 * 3600000) / dayMs);

function WeeklyMoodChart({ entries, today }: { entries: JournalEntry[]; today: number }) {
  const currentDay = malaysiaDay(today);
  const weekday = (new Date(currentDay * dayMs).getUTCDay() + 6) % 7;
  const monday = currentDay - weekday;
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(label => ({
    label, total: 0, count: 0,
  }));
  for (const entry of entries) {
    const day = days[malaysiaDay(entry.timestamp) - monday];
    const score = moodScores[entry.mood];
    if (!day || !Number.isFinite(score)) continue;
    day.total += score;
    day.count++;
  }

  return (
    <div data-guide="weekly-mood" className="min-w-0 rounded-[24px] bg-[#dce8fb] p-6 text-left text-[#3c3489] sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#53638b]">Your weekly mood</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Daily average out of 5</h2>
        </div>
        <CalendarDots size={28} weight="duotone" className="text-[#5f5de8]" />
      </div>
      {days.some(day => day.count) ? (
        <ul className="mt-5 grid grid-cols-7 gap-1 text-center text-[11px] sm:gap-2 sm:text-xs">
          {days.map(({ label, total, count }, index) => {
            const average = count ? total / count : 0;
            const isToday = index === weekday;
            return (
              <li key={label} aria-current={isToday ? "date" : undefined}>
                <div className="flex h-24 flex-col justify-end gap-1 border-b border-[#aabce6]">
                  {count > 0 ? <>
                    <span>{average.toFixed(1)}</span>
                    <span className="sr-only">from {count} saved journal entries</span>
                    <div className={isToday ? "rounded-t-lg bg-[#5f5de8]" : "rounded-t-lg bg-[#aabce6]"}
                      style={{ height: (average / 5) * 72 }} />
                  </> : <span className="sr-only">No saved mood</span>}
                </div>
                <div className={isToday ? "mt-2 font-bold text-[#403dc4]" : "mt-2"}>{label}</div>
                {isToday && <div className="text-[10px] text-[#403dc4]">Today</div>}
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-7 text-sm">Save a journal entry to see your mood here this week.</p>}
    </div>
  );
}

export default function JournalPage() {
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [user, setUser] = useState<JournalUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeMood, setActiveMood] = useState<MoodName>("Good");
  const [today] = useState(() => Date.now());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submitInFlightRef = useRef(false);

  const loadEntries = async (uid: string) => {
    const { data, error } = await neon.from("journal_entries").select("*").order("timestamp", { ascending: false });
    if (error) throw error;
    setEntries(await Promise.all((data as DbJournalEntry[] ?? []).map(async (entry) => ({
      id: entry.id,
      timestamp: new Date(entry.timestamp).getTime(),
      title: entry.title,
      mood: entry.mood,
      excerpt: entry.excerpt || "",
      tags: entry.tags || [],
      favorite: entry.favorite ?? false,
      images: await decryptJournalImages(uid, entry.images || []),
    }))));
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data: { session } } = await neon.auth.getSession();
      if (!session) { router.replace("/login"); return; }
      if (cancelled) return;
      setUser(session.user);
      if (!(await restoreChatEncryptionKey(session.user.id))) {
        const returnPath = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?reason=private-history&redirectTo=${encodeURIComponent(returnPath)}`);
        return;
      }
      try { await loadEntries(session.user.id); } catch (error) { console.error("Could not load journal entries:", error); }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [router]);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? entries.filter((entry) => `${entry.title} ${entry.excerpt} ${entry.tags.join(" ")}`.toLowerCase().includes(query)) : entries;
  }, [entries, search]);

  const editingEntry = editingId ? entries.find((entry) => entry.id === editingId) ?? null : null;
  const initialEntry: ModalInitialEntry | null = editingEntry ? { title: editingEntry.title, tags: editingEntry.tags, description: editingEntry.excerpt, images: editingEntry.images, timestamp: editingEntry.timestamp } : null;
  const activeMoodOption = moods.find((mood) => mood.name === activeMood) ?? moods[1];
  const openNewEntry = (mood: MoodName = activeMood) => { setActiveMood(mood); setEditingId(null); setSaveError(null); setModalOpen(true); };

  const handleSubmit = async (payload: MoodEntryPayload, action: "save" | "continue") => {
    if (!user || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setSaveError(null);
    try {
      const title = payload.title.trim() || `Feeling ${payload.mood}`;
      const values = { timestamp: new Date(payload.timestamp).toISOString(), title, mood: payload.mood, excerpt: payload.description.trim() || "No additional notes for this entry.", tags: payload.tags, images: await encryptJournalImages(user.id, payload.images) };
      let entryId = editingId;
      if (editingId) {
        const { error } = await neon.from("journal_entries").update(values).eq("id", editingId).select("id").single();
        if (error) throw error;
      } else {
        const { data, error } = await neon.from("journal_entries").insert({ ...values, user_id: user.id, favorite: false }).select("id").single();
        if (error) throw error;
        entryId = data.id;
      }
      const moodSaved = await syncMoodOnlyCheckin(payload.mood, new Date(values.timestamp).getTime());
      if (action === "continue" && entryId) {
        router.push(`/chat?entryId=${entryId}`);
        return;
      }
      await loadEntries(user.id);
      setModalOpen(false);
      setEditingId(null);
      setSavedMessage(moodSaved ? "Your journal entry is saved." : "Journal saved, but the mood check-in could not be synced.");
      window.setTimeout(() => setSavedMessage(null), 3000);
    } catch (error) {
      console.error("Could not save journal entry:", error);
      setSaveError("Your entry could not be saved. Check your connection and try again.");
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId || !user) return;
    const { error } = await neon.from("journal_entries").delete().eq("id", editingId);
    if (error) return console.error("Could not delete journal entry:", error);
    setEntries((current) => current.filter((entry) => entry.id !== editingId));
    setModalOpen(false);
    setEditingId(null);
  };

  return (
    <div className={`min-h-screen ${isDarkMode ? "bg-[#171b32] text-white" : "bg-[#edf1fa] text-[#2a2d45]"} font-sans antialiased flex transition-colors duration-500`}>
      <AppSidebar isDarkMode={isDarkMode} onToggleDarkMode={() => setIsDarkMode(!isDarkMode)} isSidebarCollapsed={isSidebarCollapsed} onToggleSidebarCollapsed={() => setIsSidebarCollapsed(!isSidebarCollapsed)} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} />
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <BackgroundDecor isDarkMode={isDarkMode} />

        <section className="relative overflow-hidden rounded-b-[42px] bg-[#5f5de8] px-5 pb-28 pt-6 text-white shadow-[0_18px_0_rgba(95,93,232,0.08)] sm:px-10 lg:rounded-bl-[52px] lg:px-14 lg:pb-32">
          <div className="relative z-10 flex items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[16px] border border-white/30 bg-white/15"><Sparkle weight="fill" size={20} /></span><span className="text-lg font-semibold tracking-tight">JomLuah</span></div><span className="hidden rounded-full border border-white/25 bg-white/12 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/85 sm:inline-flex">Your private journal</span><span className="sm:hidden"><MobileLogoutButton tone="dark" /></span></div>
          <div className="relative z-10 mx-auto mt-12 grid max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_auto]"><div className="max-w-2xl text-left"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Your private journal</p><h1 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">A little room for how today feels</h1><p className="mt-5 max-w-lg text-sm leading-6 text-white/75 sm:text-base">Write the small things down. They are often the ones that help you understand yourself.</p><p className="mt-5 text-xs font-medium text-white/65">{displayDayDate(today)}</p></div><div className="flex items-center justify-start gap-5 lg:justify-center"><div className="relative"><MoodBuddy mood={activeMood} large /><Sparkle className="absolute -bottom-6 -left-8 text-[#ffd76a]" size={30} weight="fill" /></div><div className="hidden flex-col gap-2 sm:flex"><span className="text-xs font-semibold text-white/70">Today&apos;s buddy</span><CompanionShelf mood={activeMood} /></div></div></div>
        </section>

        <MobileBottomNav />

        <main className="relative z-10 mx-auto -mt-14 w-full max-w-6xl space-y-6 px-5 pb-28 sm:px-10 lg:px-14 lg:pb-12">
          <section className={`${isDarkMode ? "border-white/10 bg-[#22294a]" : "border-white bg-white"} grid gap-6 rounded-[30px] border p-5 shadow-[0_18px_40px_rgba(54,63,121,0.10)] sm:p-8 lg:grid-cols-[1.15fr_0.85fr]`} aria-labelledby="mood-prompt">
            <div className="text-left">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-[0.16em] sm:hidden ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>How are you feeling?</p>
                  <p className={`hidden text-xs font-semibold uppercase tracking-[0.16em] sm:block ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>Start with how you feel</p>
                  <h2 id="mood-prompt" className={`mt-3 hidden max-w-md text-3xl font-semibold leading-tight tracking-[-0.03em] sm:block ${isDarkMode ? "text-white" : "text-[#3c3489]"}`}>What is on your mind today?</h2>
                </div>
                <span className="hidden h-10 w-10 place-items-center rounded-[14px] bg-[#f0efff] text-[#5f5de8] sm:grid"><PencilSimple size={19} weight="duotone" /></span>
              </div>

              <div data-guide="diary-moods" className="mt-6 grid grid-cols-4 gap-2 sm:hidden">
                {moods.map((mood) => (
                  <button
                    key={mood.name}
                    type="button"
                    onClick={() => openNewEntry(mood.name)}
                    aria-label={`Log mood ${mood.name}`}
                    className="flex min-w-0 flex-col items-center gap-2 rounded-[18px] border border-[#e7e9f1] bg-[#fafbfe] px-1.5 py-3 text-center transition-[transform,border-color,box-shadow] duration-200 active:scale-[0.98] hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5f5de8]"
                  >
                    <MoodAsset mood={mood.name} size="sm" />
                    <span className="text-[11px] font-semibold text-[#6f748b]">{mood.name}</span>
                  </button>
                ))}
              </div>

              <div data-guide="diary-moods" className="mt-7 hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-4">
                {moods.map((mood) => {
                  const isActive = activeMood === mood.name;
                  return <button key={mood.name} type="button" onClick={() => openNewEntry(mood.name)} aria-label={`Log mood ${mood.name}`} aria-pressed={isActive} className={`relative rounded-[20px] border p-4 text-left transition-[transform,background-color,border-color] duration-200 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5f5de8] ${isActive ? "border-[#5f5de8] bg-[#f0efff]" : isDarkMode ? "border-white/10 bg-white/5" : "border-[#e7e9f1] bg-[#fafbfe]"}`}><div className="flex items-center justify-between gap-2">{mood.icon}{isActive && <span className="grid h-5 w-5 place-items-center rounded-full bg-[#5f5de8] text-white"><Check size={12} weight="bold" /></span>}</div><p className={`mt-4 text-sm font-semibold ${isActive || !isDarkMode ? "text-[#3c3489]" : "text-white"}`}>{mood.name}</p><p className="mt-1 text-[11px] leading-4 text-[#8b91a8]">{mood.note}</p></button>;
                })}
              </div>

              <button type="button" onClick={() => openNewEntry(activeMood)} className="mt-7 hidden items-center gap-2 text-sm font-semibold text-[#5f5de8] transition-colors hover:text-[#4542c8] sm:inline-flex">Open a blank page <ArrowRight size={17} weight="bold" /></button>
            </div>

            <div className="relative hidden overflow-hidden rounded-[24px] bg-[#e9e8ff] p-6 text-left lg:block">
              <span className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#d0cdfc]" />
              <span className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-[#c7f0e2]" />
              <div className="relative z-10 flex h-full flex-col justify-between gap-8">
                <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7775b9]">Your mood buddy says</p><p className="mt-4 max-w-xs text-2xl font-semibold leading-tight tracking-[-0.03em] text-[#30335f]">“{activeMoodOption.note}. You can start with one honest line.”</p></div>
                <div className="flex items-end justify-between gap-4"><span className="text-xs font-medium text-[#7775b9]">No perfect words needed</span><MoodBuddy mood={activeMood} /></div>
              </div>
            </div>
          </section>

          <section className="text-left" aria-labelledby="recent-entries"><div data-guide="entries" className="flex flex-col gap-4 px-1 sm:flex-row sm:items-end sm:justify-between"><div><p className={`text-xs font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>Keep the little moments</p><h2 id="recent-entries" className={`mt-2 text-2xl font-semibold tracking-[-0.03em] ${isDarkMode ? "text-white" : "text-[#3c3489]"}`}>Recent entries</h2></div><label className={`flex w-full items-center gap-2 rounded-full border px-4 py-2.5 sm:w-72 ${isDarkMode ? "border-white/10 bg-white/5" : "border-white bg-white"}`}><MagnifyingGlass className={isDarkMode ? "text-white/50" : "text-[#858aa3]"} size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search entries" className={`w-full bg-transparent text-sm outline-none ${isDarkMode ? "text-white placeholder:text-white/40" : "text-[#3c3489] placeholder:text-[#9ba2b8]"}`} /></label></div>{loading ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className={`h-52 animate-pulse rounded-[24px] ${isDarkMode ? "bg-white/5" : "bg-white/70"}`} />)}</div> : filteredEntries.length === 0 ? <div className={`mt-4 rounded-[24px] border border-dashed p-12 text-center ${isDarkMode ? "border-white/10" : "border-[#cfd7e8]"}`}><Notebook className={`mx-auto h-10 w-10 ${isDarkMode ? "text-white/45" : "text-[#858aa3]"}`} /><p className={`mt-4 font-semibold ${isDarkMode ? "text-white" : "text-[#3c3489]"}`}>{search ? "No entries match your search." : "Your first entry is waiting here."}</p><p className={`mt-1 text-sm ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>Write a few lines about what today feels like.</p></div> : <div className="mt-4 grid gap-4 lg:grid-cols-3">{filteredEntries.map((entry, index) => { const mood = moods.find((item) => item.name === entry.mood) ?? moods[index % moods.length]; return <article key={entry.id} className={`group relative overflow-hidden rounded-[24px] border border-white/80 p-5 shadow-[0_10px_26px_rgba(54,63,121,0.06)] ${isDarkMode ? "border-white/10 bg-[#22294a]" : mood.entryTint} transition-transform duration-200 hover:-translate-y-1`}><div className="flex items-start justify-between gap-3"><span className={`text-[11px] font-medium ${isDarkMode ? "text-white/55" : "text-[#7f849b]"}`}>{displayDate(entry.timestamp)}</span><span className="grid h-11 w-11 place-items-center rounded-[13px] bg-white/75"><MoodAsset mood={(mood.name as MoodName)} size="sm" /></span></div><h3 className={`mt-5 line-clamp-1 text-xl font-semibold tracking-[-0.02em] ${isDarkMode ? "text-white" : "text-[#3c3489]"}`}>{entry.title}</h3><p className={`mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 ${isDarkMode ? "text-white/65" : "text-[#68708e]"}`}>{entry.excerpt || "Nothing written yet."}</p>{entry.images.length > 0 && <div className="mt-4 flex gap-2 overflow-hidden" aria-label={`${entry.images.length} photo${entry.images.length === 1 ? "" : "s"} attached`}><div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-neutral-200/70 bg-neutral-100 dark:border-white/10 dark:bg-white/5"><Image src={entry.images[0]} alt={`Photo attached to ${entry.title}`} fill unoptimized sizes="80px" className="object-cover" /></div>{entry.images.length > 1 && <span className={`self-center text-xs font-semibold ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>+{entry.images.length - 1}</span>}</div>}<div className={`mt-5 flex items-center justify-between border-t pt-3 ${isDarkMode ? "border-white/10" : "border-white/70"}`}><span className={`flex items-center gap-2 text-xs font-medium ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}><Clock size={14} /> {entry.mood} day · {wordCount(entry)}</span><button type="button" onClick={() => { setActiveMood((mood.name as MoodName)); setEditingId(entry.id); setSaveError(null); setModalOpen(true); }} aria-label={`Edit ${entry.title}`} className={`rounded-full p-2 opacity-70 transition hover:bg-[#5f5de8]/10 hover:text-[#5f5de8] sm:opacity-0 sm:group-hover:opacity-100 ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}><PencilSimple size={16} /></button></div></article>; })}</div>}</section>

          <section className="grid gap-4 pb-6 lg:grid-cols-[1.3fr_0.7fr]">
            <WeeklyMoodChart entries={entries} today={today} />
            <div className="rounded-[24px] bg-[#5148cf] p-6 text-left text-white sm:p-7"><Sparkle size={23} weight="duotone" className="text-[#ffd76a]" /><p className="mt-6 text-2xl font-semibold leading-tight tracking-[-0.03em]">One page at a time is still progress</p><p className="mt-4 text-sm leading-6 text-white/65">Come back whenever you need a quieter place to sort through the day.</p><div className="mt-6 overflow-x-auto pb-1"><CompanionShelf mood={activeMood} /></div></div></section>
        </main>
      </div>
      {savedMessage && <div role="status" className="fixed bottom-6 left-1/2 z-[9999] -translate-x-1/2 rounded-full bg-[#5148cf] px-5 py-3 text-sm font-semibold text-white shadow-xl">{savedMessage}</div>}
      <MoodEntryModal isOpen={modalOpen} mood={activeMoodOption} isDarkMode={isDarkMode} initialEntry={initialEntry} isSubmitting={isSubmitting} errorMessage={saveError} onClose={() => { setModalOpen(false); setEditingId(null); }} onSubmit={handleSubmit} onDelete={editingId ? handleDelete : undefined} />
    </div>
  );
}
