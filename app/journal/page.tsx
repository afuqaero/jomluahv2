"use client";

import { moodScores, syncMoodOnlyCheckin } from "../lib/syncMoodOnlyCheckin";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDots, Sparkle } from "@phosphor-icons/react";
import { neon } from "../lib/neonClient";
import { decryptJournalImages, encryptJournalImages, restoreChatEncryptionKey } from "../lib/chatEncryption";
import AppSidebar, { MobileBottomNav, MobileLogoutButton } from "../components/AppSidebar";
import { useAppTheme } from "../components/useAppTheme";
import MoodPath, { dayKey, dayNoon, monthKey } from "./MoodPath";
import MoodEntryModal, { type ModalInitialEntry, type MoodEntryPayload, type ModalMood } from "../dashboard/MoodEntryModal";

type MoodName = "Happy" | "Good" | "Okay" | "Sad";
type MoodOption = ModalMood & { name: MoodName };
type JournalEntry = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; favorite: boolean; images: string[] };
type JournalUser = { id: string };
type DbJournalEntry = { id: string; timestamp: string; title: string; mood: string; excerpt?: string | null; tags?: string[] | null; favorite?: boolean; images?: string[] | null };

const moodAssets: Record<MoodName, string> = {
  Happy: "/assets/companions/mood-happy.png",
  Good: "/assets/companions/mood-good.png",
  Okay: "/assets/companions/mood-neutral.png",
  Sad: "/assets/companions/mood-sad.png",
};

const moods: MoodOption[] = [
  { name: "Happy", color: "bg-amber-100", icon: <MoodAsset mood="Happy" size="card" /> },
  { name: "Good", color: "bg-emerald-100", icon: <MoodAsset mood="Good" size="card" /> },
  { name: "Okay", color: "bg-sky-100", icon: <MoodAsset mood="Okay" size="card" /> },
  { name: "Sad", color: "bg-indigo-100", icon: <MoodAsset mood="Sad" size="card" /> },
];

function MoodAsset({ mood, size = "sm", className = "" }: { mood: MoodName; size?: "sm" | "card"; className?: string }) {
  const dimensions = size === "card" ? 72 : 48;
  return <Image src={moodAssets[mood]} alt="" width={dimensions} height={dimensions} className={`h-auto w-auto object-contain ${className}`} />;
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
  const [month, setMonth] = useState(() => monthKey(dayKey(Date.now())));
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [writeAt, setWriteAt] = useState<number | null>(null);
  const [readOnly, setReadOnly] = useState(false);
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

  const editingEntry = editingId ? entries.find((entry) => entry.id === editingId) ?? null : null;
  const initialEntry: ModalInitialEntry | null = editingEntry ? { title: editingEntry.title, tags: editingEntry.tags, description: editingEntry.excerpt, images: editingEntry.images, timestamp: editingEntry.timestamp } : writeAt !== null ? { title: "", tags: [], description: "", images: [], timestamp: writeAt } : null;
  const activeMoodOption = moods.find((mood) => mood.name === activeMood) ?? moods[1];
  const openNewEntry = (mood: MoodName = activeMood, at: number | null = null) => { setActiveMood(mood); setEditingId(null); setWriteAt(at); setReadOnly(false); setSaveError(null); setModalOpen(true); };
  const openEntry = (entry: { id: string; mood: string }) => { setActiveMood(moods.find((mood) => mood.name === entry.mood)?.name ?? "Okay"); setEditingId(entry.id); setWriteAt(null); setReadOnly(true); setSaveError(null); setModalOpen(true); };
  const showDay = (timestamp: number) => { const day = dayKey(timestamp); setMonth(monthKey(day)); setPickedDay(day); };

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
      setSearch("");
      showDay(payload.timestamp);
      setFreshId(entryId);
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

        <div className="relative z-10 flex items-center justify-between bg-[#5f5de8] px-5 py-4 text-white sm:hidden">
          <div className="flex items-center gap-3"><Sparkle weight="fill" size={20} /><span className="text-lg font-semibold tracking-tight">JomLuah</span></div>
          <MobileLogoutButton tone="dark" />
        </div>

        <MobileBottomNav />

        <main className={`relative z-10 w-full pb-28 lg:pb-12 ${isDarkMode ? "mp-dark" : ""}`}>
          <section className={`flex flex-col gap-4 px-4 py-5 text-left lg:flex-row lg:items-center lg:justify-between lg:px-11 ${isDarkMode ? "bg-[#22294a]" : "bg-white"}`} aria-labelledby="mood-prompt">
            <div>
              <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${isDarkMode ? "text-white/55" : "text-[#858aa3]"}`}>Your private journal</p>
              <h1 id="mood-prompt" className={`mt-1 text-2xl font-semibold tracking-[-0.03em] ${isDarkMode ? "text-white" : "text-[#3c3489]"}`}>
                <span className="sm:hidden">How are you feeling?</span><span className="hidden sm:inline">What is on your mind today?</span>
              </h1>
              <button type="button" onClick={() => openNewEntry(activeMood)} className="mt-1 hidden items-center gap-2 text-sm font-semibold text-[#5f5de8] hover:text-[#4542c8] sm:inline-flex">Start with how you feel, or open a blank page <ArrowRight size={16} weight="bold" /></button>
            </div>
            <div data-guide="diary-moods" className="grid grid-cols-4 gap-2 sm:gap-3">
              {moods.map((mood) => (
                <button
                  key={mood.name}
                  type="button"
                  onClick={() => openNewEntry(mood.name)}
                  aria-label={`Log mood ${mood.name}`}
                  className={`flex min-w-0 flex-col items-center gap-1.5 rounded-[18px] border px-2 py-2.5 transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5f5de8] sm:min-w-[92px] ${isDarkMode ? "border-white/10 bg-white/5 text-white" : "border-[#e7e9f1] bg-[#fafbfe] text-[#3c3489]"}`}
                >
                  <MoodAsset mood={mood.name} size="sm" className="!h-12 !w-12" />
                  <span className="text-xs font-semibold">{mood.name}</span>
                </button>
              ))}
            </div>
          </section>

          <MoodPath
            entries={entries}
            today={today}
            loading={loading}
            month={month}
            picked={pickedDay}
            freshId={freshId}
            search={search}
            onSearch={setSearch}
            onMonth={(next) => { setMonth(next); setPickedDay(null); }}
            onPick={setPickedDay}
            onOpen={openEntry}
            onChat={(entry) => router.push(`/chat?entryId=${entry.id}`)}
            onWrite={(mood, day) => openNewEntry(mood, dayNoon(day))}
          />

          <div className="px-4 py-6 lg:px-11"><WeeklyMoodChart entries={entries} today={today} /></div>
        </main>
      </div>
      {savedMessage && <div role="status" className="fixed bottom-6 left-1/2 z-[9999] -translate-x-1/2 rounded-full bg-[#5148cf] px-5 py-3 text-sm font-semibold text-white shadow-xl">{savedMessage}</div>}
      <MoodEntryModal isOpen={modalOpen} mood={activeMoodOption} isDarkMode={isDarkMode} initialEntry={initialEntry} isReadOnly={readOnly} isEditing={editingId !== null} isSubmitting={isSubmitting} errorMessage={saveError} onClose={() => { setModalOpen(false); setEditingId(null); }} onSubmit={handleSubmit} onDelete={editingId ? handleDelete : undefined} />
    </div>
  );
}
