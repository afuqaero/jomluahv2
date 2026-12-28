"use client";

import { syncMoodOnlyCheckin } from "../lib/syncMoodOnlyCheckin";
import { loadMoodCheckins, moodOnlyDays, type MoodCheckin } from "../lib/moodOnly";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkle } from "@phosphor-icons/react";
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
  Happy: "/assets/moods/mood-happy.svg",
  Good: "/assets/moods/mood-good.svg",
  Okay: "/assets/moods/mood-neutral.svg",
  Sad: "/assets/moods/mood-sad.svg",
};

const moods: MoodOption[] = [
  { name: "Happy", color: "bg-amber-100", icon: <MoodAsset mood="Happy" size="card" /> },
  { name: "Good", color: "bg-emerald-100", icon: <MoodAsset mood="Good" size="card" /> },
  { name: "Okay", color: "bg-sky-100", icon: <MoodAsset mood="Okay" size="card" /> },
  { name: "Sad", color: "bg-indigo-100", icon: <MoodAsset mood="Sad" size="card" /> },
];

function MoodAsset({ mood, size = "card", className = "" }: { mood: MoodName; size?: "sm" | "card"; className?: string }) {
  const dimensions = size === "card" ? 72 : 48;
  return <Image src={moodAssets[mood]} alt="" width={dimensions} height={dimensions} className={`h-auto w-auto object-contain ${className}`} />;
}

export default function JournalPage() {
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [user, setUser] = useState<JournalUser | null>(null);
  const [checkins, setCheckins] = useState<MoodCheckin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeMood, setActiveMood] = useState<MoodName>("Good");
  const [needsMood, setNeedsMood] = useState(false);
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
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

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
    setCheckins(await loadMoodCheckins());
    setHasLoaded(true);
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
      try { await loadEntries(session.user.id); } catch (error) { console.error("Could not load journal entries:", error); if (!cancelled) setLoadFailed(true); }
      if (!cancelled) setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [router]);

  const editingEntry = editingId ? entries.find((entry) => entry.id === editingId) ?? null : null;
  const initialEntry: ModalInitialEntry | null = editingEntry ? { title: editingEntry.title, tags: editingEntry.tags, description: editingEntry.excerpt, images: editingEntry.images, timestamp: editingEntry.timestamp } : writeAt !== null ? { title: "", tags: [], description: "", images: [], timestamp: writeAt } : null;
  const activeMoodOption = moods.find((mood) => mood.name === activeMood) ?? moods[1];
  const openNewEntry = (at: number | null = null, mood?: string) => { const known = moods.find((option) => option.name === mood)?.name; setNeedsMood(!known); if (known) setActiveMood(known); setEditingId(null); setWriteAt(at); setReadOnly(false); setSaveError(null); setModalOpen(true); };
  const openEntry = (entry: { id: string; mood: string }) => { setNeedsMood(false); setActiveMood(moods.find((mood) => mood.name === entry.mood)?.name ?? "Okay"); setEditingId(entry.id); setWriteAt(null); setReadOnly(true); setSaveError(null); setModalOpen(true); };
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

        <main className={`relative z-10 flex min-h-screen w-full flex-col pb-28 lg:pb-12 ${isDarkMode ? "mp-dark bg-[#453cb8]" : "bg-[#635bdf]"}`}>
          <MoodPath
            entries={entries}
            moodOnly={moodOnlyDays(checkins, entries.map((entry) => entry.timestamp))}
            today={today}
            loading={loading}
            loadFailed={loadFailed}
            isFirstDiary={hasLoaded && entries.length === 0}
            month={month}
            picked={pickedDay}
            freshId={freshId}
            search={search}
            onSearch={setSearch}
            onMonth={(next) => { setMonth(next); setPickedDay(null); }}
            onPick={setPickedDay}
            onOpen={openEntry}
            onChat={(entry) => router.push(`/chat?entryId=${entry.id}`)}
            onWrite={(day, mood) => openNewEntry(day === dayKey(Date.now()) ? null : dayNoon(day), mood)}
          />

        </main>
      </div>
      {savedMessage && <div role="status" className="fixed bottom-6 left-1/2 z-[9999] -translate-x-1/2 rounded-full bg-[#5148cf] px-5 py-3 text-sm font-semibold text-white shadow-xl">{savedMessage}</div>}
      <MoodEntryModal moods={moods} needsMood={needsMood} onPickMood={(name) => { setActiveMood(name as MoodName); setNeedsMood(false); }} isOpen={modalOpen} mood={activeMoodOption} isDarkMode={isDarkMode} initialEntry={initialEntry} isReadOnly={readOnly} isEditing={editingId !== null} isSubmitting={isSubmitting} errorMessage={saveError} onClose={() => { setModalOpen(false); setEditingId(null); }} onSubmit={handleSubmit} onDelete={editingId ? handleDelete : undefined} />
    </div>
  );
}
