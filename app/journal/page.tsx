"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarBlank, Clock, MagnifyingGlass, Notebook, PencilSimple, Plus, Sparkle } from "@phosphor-icons/react";
import { neon } from "../lib/neonClient";
import { decryptJournalImages, encryptJournalImages, restoreChatEncryptionKey } from "../lib/chatEncryption";
import AppSidebar, { BackgroundDecor, MobileBottomNav, MobileLogoutButton } from "../components/AppSidebar";
import { useAppTheme } from "../components/useAppTheme";
import MoodEntryModal, { type ModalInitialEntry, type MoodEntryPayload, type ModalMood } from "../dashboard/MoodEntryModal";
import { HappyEmoji, GoodEmoji, OkayEmoji, SadEmoji } from "../dashboard/ResponsiveAssets";

type JournalEntry = { id: string; timestamp: number; title: string; mood: string; excerpt: string; tags: string[]; favorite: boolean; images: string[] };
type JournalUser = { id: string };
type DbJournalEntry = { id: string; timestamp: string; title: string; mood: string; excerpt?: string | null; tags?: string[] | null; favorite?: boolean; images?: string[] | null };
const moods: ModalMood[] = [
  { name: "Happy", icon: <HappyEmoji className="w-8 h-8" />, color: "bg-amber-100" },
  { name: "Good", icon: <GoodEmoji className="w-8 h-8" />, color: "bg-emerald-100" },
  { name: "Okay", icon: <OkayEmoji className="w-8 h-8" />, color: "bg-sky-100" },
  { name: "Sad", icon: <SadEmoji className="w-8 h-8" />, color: "bg-indigo-100" },
];
const displayDate = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", month: "long", day: "numeric", year: "numeric" }).format(timestamp);
const displayDayDate = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" }).format(timestamp);
const displayTime = (timestamp: number) => new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", minute: "2-digit", hour12: true }).format(timestamp);
const wordCount = (entry: JournalEntry) => `${`${entry.title} ${entry.excerpt}`.trim().split(/\s+/).filter(Boolean).length} words`;

export default function JournalPage() {
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [user, setUser] = useState<JournalUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeMood, setActiveMood] = useState("Good");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const loadEntries = async (uid: string) => {
    const { data, error } = await neon.from("journal_entries").select("*").order("timestamp", { ascending: false });
    if (error) throw error;
    setEntries(await Promise.all((data as DbJournalEntry[] ?? []).map(async (entry) => ({
      id: entry.id, timestamp: new Date(entry.timestamp).getTime(), title: entry.title, mood: entry.mood,
      excerpt: entry.excerpt || "", tags: entry.tags || [], favorite: entry.favorite ?? false,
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
  const openNewEntry = (mood = "Good") => { setActiveMood(mood); setEditingId(null); setModalOpen(true); };

  const handleSubmit = async (payload: MoodEntryPayload) => {
    if (!user) return;
    const title = payload.title.trim() || `Feeling ${payload.mood}`;
    const values = { timestamp: new Date(payload.timestamp).toISOString(), title, mood: payload.mood, excerpt: payload.description.trim() || "No additional notes for this entry.", tags: payload.tags, images: await encryptJournalImages(user.id, payload.images) };
    if (editingId) {
      const { error } = await neon.from("journal_entries").update(values).eq("id", editingId);
      if (error) return console.error("Could not update journal entry:", error);
    } else {
      const { error } = await neon.from("journal_entries").insert({ ...values, user_id: user.id, favorite: false });
      if (error) return console.error("Could not save journal entry:", error);
    }
    await loadEntries(user.id); setModalOpen(false); setEditingId(null); setSavedMessage("Your journal entry is saved."); window.setTimeout(() => setSavedMessage(null), 3000);
  };

  const handleDelete = async () => {
    if (!editingId || !user) return;
    const { error } = await neon.from("journal_entries").delete().eq("id", editingId);
    if (error) return console.error("Could not delete journal entry:", error);
    setEntries((current) => current.filter((entry) => entry.id !== editingId)); setModalOpen(false); setEditingId(null);
  };

  return <div className={`min-h-screen ${theme.bg} font-sans antialiased flex transition-colors duration-500`}>
    <AppSidebar isDarkMode={isDarkMode} onToggleDarkMode={() => setIsDarkMode(!isDarkMode)} isSidebarCollapsed={isSidebarCollapsed} onToggleSidebarCollapsed={() => setIsSidebarCollapsed(!isSidebarCollapsed)} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} />
    <div className="flex-1 min-w-0 relative overflow-hidden"><BackgroundDecor isDarkMode={isDarkMode} />
      <section className="relative overflow-hidden rounded-b-[40px] bg-gradient-to-br from-[#6366F1] to-[#4F46E5] px-6 pb-24 pt-6 text-white shadow-lg lg:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-white/80 bg-white/10"><Sparkle weight="fill" className="h-4 w-4" /></span>
            <span className="text-xl font-bold tracking-tight">JomLuah</span>
          </div>
          <MobileLogoutButton tone="dark" />
        </div>
        <div className="mt-12 text-left">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">Your private journal</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Make room for your thoughts</h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">Write honestly, keep the small moments, and come back when you want to understand your patterns.</p>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-white/70">{displayDayDate(Date.now())}</p>
        </div>
      </section>
      <MobileBottomNav />
      <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-28 pt-0 sm:px-8 lg:px-12 lg:py-12 lg:pb-12">
        <header className="hidden flex-col gap-6 border-b border-neutral-200/70 pb-8 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between lg:flex">
          <div className="max-w-2xl text-left"><div className={`mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${theme.textMuted}`}><Notebook weight="duotone" className="h-5 w-5 text-[#6366F1]" /> Your private journal</div><h1 className={`text-4xl font-light tracking-tight sm:text-5xl ${theme.textHeading}`}>Make room for <span className="font-extrabold text-[#6366F1]">your thoughts.</span></h1><p className={`mt-3 max-w-xl text-sm leading-6 ${theme.textMuted}`}>Write honestly, keep the small moments, and come back when you want to understand your patterns.</p></div>
          <button onClick={() => openNewEntry()} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#6366F1] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:bg-[#4F46E5]"><Plus weight="bold" className="h-4 w-4" /> New journal entry</button>
        </header>
        <section className="mt-[-48px] grid gap-5 lg:mt-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className={`${theme.card} rounded-3xl p-6 text-left sm:p-8`}><div className="flex items-start justify-between gap-5"><div><p className={`text-xs font-bold uppercase tracking-[0.16em] ${theme.textMuted}`}>Start with how you feel</p><h2 className={`mt-2 text-2xl font-extrabold ${theme.textHeading}`}>What is on your mind today?</h2></div><Sparkle weight="duotone" className="h-7 w-7 shrink-0 text-[#6366F1]" /></div><div className="mt-6 grid grid-cols-4 gap-2 sm:max-w-md sm:gap-3">{moods.map((mood) => <button key={mood.name} onClick={() => openNewEntry(mood.name)} className={`flex flex-col items-center gap-2 rounded-2xl border p-3 transition hover:-translate-y-1 ${activeMood === mood.name ? "border-[#6366F1] bg-[#6366F1]/10" : "border-neutral-200/80 bg-white/60 dark:border-white/10 dark:bg-white/5"}`}>{mood.icon}<span className={`text-[10px] font-bold ${theme.textMuted}`}>{mood.name}</span></button>)}</div><button onClick={() => openNewEntry(activeMood)} className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#6366F1] hover:underline">Open a blank page <ArrowRight weight="bold" className="h-4 w-4" /></button></div>
          <div className="hidden rounded-3xl bg-[#25283A] p-6 text-left text-white shadow-xl shadow-slate-900/10 sm:p-8 lg:block"><p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">A gentle reminder</p><p className="mt-5 text-2xl font-light leading-snug">You do not need perfect words. A few honest lines are enough for today.</p><div className="mt-8 flex items-center gap-2 text-xs text-white/60"><Sparkle weight="fill" className="h-4 w-4 text-indigo-300" /> This space is yours.</div></div>
        </section>
        <section className="mt-12 text-left"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className={`text-2xl font-extrabold ${theme.textHeading}`}>Your entries</h2><p className={`mt-1 text-sm ${theme.textMuted}`}>{entries.length} {entries.length === 1 ? "entry" : "entries"} saved privately.</p></div><label className={`flex w-full items-center gap-2 rounded-full border px-4 py-2.5 sm:w-72 ${isDarkMode ? "border-white/10 bg-white/5" : "border-neutral-200 bg-white"}`}><MagnifyingGlass className={`h-4 w-4 ${theme.textMuted}`} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your entries" className={`w-full bg-transparent text-sm outline-none ${theme.textHeading} placeholder:text-neutral-400`} /></label></div>
          {loading ? <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className={`h-52 animate-pulse rounded-3xl ${isDarkMode ? "bg-white/5" : "bg-neutral-100"}`} />)}</div> : filteredEntries.length === 0 ? <div className={`mt-6 rounded-3xl border border-dashed p-12 text-center ${isDarkMode ? "border-white/10" : "border-neutral-300"}`}><Notebook className={`mx-auto h-10 w-10 ${theme.textMuted}`} /><p className={`mt-4 font-semibold ${theme.textHeading}`}>{search ? "No entries match your search." : "Your first entry is waiting here."}</p><p className={`mt-1 text-sm ${theme.textMuted}`}>Write a few lines about what today feels like.</p></div> : <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filteredEntries.map((entry) => { const mood = moods.find((item) => item.name === entry.mood); return <article key={entry.id} className={`${theme.card} group relative rounded-3xl p-5 text-left transition hover:-translate-y-1 hover:shadow-xl`}><div className="flex items-start justify-between gap-3"><div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide ${theme.textMuted}`}><CalendarBlank className="h-3.5 w-3.5" /> {displayDate(entry.timestamp)}</div><span className="text-xl">{mood?.name === "Happy" ? "😊" : mood?.name === "Good" ? "🙂" : mood?.name === "Okay" ? "😐" : "😔"}</span></div><h3 className={`mt-5 line-clamp-1 font-journal text-2xl ${theme.textHeading}`}>{entry.title}</h3><p className={`mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 ${theme.textMuted}`}>{entry.excerpt || "Nothing written yet."}</p>{entry.images.length > 0 && <div className="mt-4 flex gap-2 overflow-hidden" aria-label={`${entry.images.length} photo${entry.images.length === 1 ? "" : "s"} attached`}><div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-neutral-200/70 bg-neutral-100 dark:border-white/10 dark:bg-white/5"><img src={entry.images[0]} alt={`Photo attached to ${entry.title}`} className="h-full w-full object-cover" /></div>{entry.images.length > 1 && <span className={`self-center text-xs font-semibold ${theme.textMuted}`}>+{entry.images.length - 1}</span>}</div>}<div className="mt-5 flex items-center justify-between border-t border-neutral-200/60 pt-3 dark:border-white/10"><span className={`flex items-center gap-1.5 text-[10px] ${theme.textMuted}`}><Clock className="h-3.5 w-3.5" /> {displayTime(entry.timestamp)} · {wordCount(entry)}</span><button onClick={() => { setActiveMood(entry.mood); setEditingId(entry.id); setModalOpen(true); }} aria-label={`Edit ${entry.title}`} className="rounded-full p-2 text-neutral-400 opacity-70 transition hover:bg-[#6366F1]/10 hover:text-[#6366F1] sm:opacity-0 sm:group-hover:opacity-100"><PencilSimple className="h-4 w-4" /></button></div></article>; })}</div>}
        </section>
      </main>
    </div>
    {savedMessage && <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#25283A] px-5 py-3 text-sm font-semibold text-white shadow-xl">{savedMessage}</div>}
    <MoodEntryModal isOpen={modalOpen} mood={moods.find((mood) => mood.name === activeMood) ?? moods[1]} isDarkMode={isDarkMode} initialEntry={initialEntry} onClose={() => { setModalOpen(false); setEditingId(null); }} onSubmit={handleSubmit} onDelete={editingId ? handleDelete : undefined} />
  </div>;
}
