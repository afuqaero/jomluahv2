"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Plus,
  TrashSimple,
  PencilSimple,
  ToggleLeft,
  ToggleRight,
  Sparkle,
  X,
} from "@phosphor-icons/react";
import AppSidebar, { MobileBottomNav, BackgroundDecor } from "../components/AppSidebar";
import { useAppTheme } from "../components/useAppTheme";

type Memory = {
  id: string;
  content: string;
  category: string;
  importance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type Preferences = {
  memory_enabled: boolean;
  journal_rag_enabled: boolean;
  context_profile: string;
  display_name: string;
  occupation: string;
  about_user: string;
  custom_instructions: string;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function MemorySettingsPage() {
  const router = useRouter();
  const { isDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [preferences, setPreferences] = useState<Preferences>({ memory_enabled: true, journal_rag_enabled: true, context_profile: "balanced", display_name: "", occupation: "", about_user: "", custom_instructions: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [personalizationStatus, setPersonalizationStatus] = useState<"idle" | "saving" | "saved">("idle");

  const activeMemories = useMemo(() => memories.filter((memory) => memory.is_active), [memories]);

  async function loadData() {
    setError("");
    const [memoryResponse, preferenceResponse] = await Promise.all([
      fetch("/api/memories", { cache: "no-store" }),
      fetch("/api/ai/preferences", { cache: "no-store" }),
    ]);
    if (memoryResponse.status === 401 || preferenceResponse.status === 401) {
      router.replace("/login");
      return;
    }
    const memoryPayload = await memoryResponse.json();
    const preferencePayload = await preferenceResponse.json();
    if (!memoryResponse.ok) throw new Error(memoryPayload.error || "Could not load saved memories.");
    setMemories(memoryPayload.memories || []);
    if (preferenceResponse.ok && preferencePayload.preferences) setPreferences(preferencePayload.preferences);
  }

  // This effect intentionally hydrates client state from the authenticated API.
  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    loadData().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load saved memories.")).finally(() => setIsLoading(false));
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  async function updatePreference(memory_enabled: boolean) {
    setPreferences((current) => ({ ...current, memory_enabled }));
    const response = await fetch("/api/ai/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memory_enabled }) });
    if (!response.ok) {
      setPreferences((current) => ({ ...current, memory_enabled: !memory_enabled }));
      setError("Could not update memory settings.");
    }
  }

  async function savePersonalization() {
    setPersonalizationStatus("saving");
    setError("");
    const response = await fetch("/api/ai/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      display_name: preferences.display_name,
      occupation: preferences.occupation,
      about_user: preferences.about_user,
      custom_instructions: preferences.custom_instructions,
    }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setPersonalizationStatus("idle");
      setError(payload.error || "Could not save personalization.");
      return;
    }
    if (payload.preferences) setPreferences((current) => ({ ...current, ...payload.preferences }));
    setPersonalizationStatus("saved");
  }

  async function addMemory(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch("/api/memories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: draft }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save memory.");
      setMemories((current) => [payload.memory, ...current.filter((memory) => memory.id !== payload.memory.id)]);
      setDraft("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save memory.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateMemory(id: string) {
    if (!editingText.trim()) return;
    setIsSaving(true);
    const response = await fetch("/api/memories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, content: editingText }) });
    const payload = await response.json();
    if (response.ok) {
      setMemories((current) => current.map((memory) => memory.id === id ? payload.memory : memory));
      setEditingId(null);
    } else {
      setError(payload.error || "Could not update memory.");
    }
    setIsSaving(false);
  }

  async function deleteMemory(id: string) {
    if (!window.confirm("Delete this saved memory?")) return;
    const response = await fetch(`/api/memories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (response.ok) setMemories((current) => current.filter((memory) => memory.id !== id));
    else setError("Could not delete memory.");
  }

  return (
    <div className={`min-h-screen ${theme.bg} font-sans antialiased flex transition-colors duration-500 pb-20 sm:pb-0`}>
      <AppSidebar isDarkMode={isDarkMode} isSidebarCollapsed={isSidebarCollapsed} onToggleSidebarCollapsed={() => setIsSidebarCollapsed(!isSidebarCollapsed)} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} />
      <div className="relative min-w-0 flex-1 overflow-hidden p-4 sm:p-8">
        <BackgroundDecor isDarkMode={isDarkMode} />
        <MobileBottomNav />
        <main className="relative z-10 mx-auto max-w-5xl space-y-8 py-4 sm:py-8">
          <button type="button" onClick={() => router.back()} className="flex items-center gap-2 text-sm text-slate-500 transition hover:text-[#6366F1]"><ArrowLeft size={17} /> Back</button>
          <header>
            <div className="flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#6366F1]/10 text-[#6366F1]"><BookOpen size={24} weight="duotone" /></div><div><h1 className={`text-3xl font-semibold tracking-tight sm:text-4xl ${theme.textHeading}`}>User personalisation</h1><p className={`mt-1 text-sm ${theme.textMuted}`}>Choose what Companion AI remembers and how it responds.</p></div></div>
          </header>

          <section className="space-y-8 border-y border-slate-200 py-8">
            <div><h2 className={`text-xl font-semibold ${theme.textHeading}`}>About you</h2><p className={`mt-1 max-w-2xl text-sm leading-6 ${theme.textMuted}`}>Add personal context that can guide every conversation. These are preferences, not retrieved memories.</p></div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Your name<input value={preferences.display_name} onChange={(event) => { setPersonalizationStatus("idle"); setPreferences((current) => ({ ...current, display_name: event.target.value })); }} maxLength={120} placeholder="What should Companion AI call you? e.g. Maya" className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
              <label className="text-sm font-medium text-slate-700">Occupation or study<input value={preferences.occupation} onChange={(event) => { setPersonalizationStatus("idle"); setPreferences((current) => ({ ...current, occupation: event.target.value })); }} maxLength={160} placeholder="e.g. final-year psychology student" className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
            </div>
            <label className="block border-t border-slate-100 pt-6 text-sm font-medium text-slate-700">More about you<textarea value={preferences.about_user} onChange={(event) => { setPersonalizationStatus("idle"); setPreferences((current) => ({ ...current, about_user: event.target.value })); }} maxLength={1200} rows={3} placeholder="For example: I enjoy quiet cafés, weekend hikes, and practical advice when I feel stuck." className="mt-2 w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
            <div className="border-t border-slate-100 pt-8"><h2 className={`text-xl font-semibold ${theme.textHeading}`}>Response preferences</h2><p className={`mt-1 text-sm leading-6 ${theme.textMuted}`}>Tell Companion AI what kind of tone, language, and guidance works best for you.</p></div>
            <label className="block text-sm font-medium text-slate-700">How should Companion AI talk to you?<textarea value={preferences.custom_instructions} onChange={(event) => { setPersonalizationStatus("idle"); setPreferences((current) => ({ ...current, custom_instructions: event.target.value })); }} maxLength={2000} rows={5} placeholder="For example: Be warm but honest. Keep replies concise, use simple language, and ask one gentle follow-up question before offering advice." className="mt-2 w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10" /></label>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Changes are not saved until you press the button.</p><div className="flex items-center gap-3"><span role="status" className="text-xs text-slate-500">{personalizationStatus === "saving" ? "Saving…" : personalizationStatus === "saved" ? "Saved" : ""}</span><button type="button" disabled={personalizationStatus === "saving"} onClick={() => void savePersonalization()} className="rounded-full bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5558df] disabled:cursor-wait disabled:opacity-60">{personalizationStatus === "saving" ? "Saving…" : "Save personalization"}</button></div></div>
            <p className="text-xs text-slate-500">These instructions guide future chats but do not replace safety rules or the latest message you send.</p>
          </section>

          <section className={`rounded-3xl border p-5 shadow-sm sm:p-7 ${isDarkMode ? "border-white/10 bg-white/[0.04]" : "border-indigo-100 bg-white/85"}`}>
            <div className="flex items-center justify-between gap-4"><div><h2 className={`text-xl font-semibold ${theme.textHeading}`}>Companion AI memory</h2><p className={`mt-1 max-w-2xl text-sm leading-6 ${theme.textMuted}`}>When enabled, JomLuah can use relevant saved memories and journal entries to make replies more personal. It retrieves only what matches the current conversation.</p></div><button type="button" aria-label="Toggle memory" onClick={() => updatePreference(!preferences.memory_enabled)} className="shrink-0 text-[#6366F1]">{preferences.memory_enabled ? <ToggleRight size={46} weight="fill" /> : <ToggleLeft size={46} />}</button></div>
            <div className={`mt-6 flex flex-wrap items-center gap-2 border-t pt-5 text-xs ${isDarkMode ? "border-white/10 text-slate-400" : "border-slate-100 text-slate-500"}`}><Sparkle size={15} className="text-[#6366F1]" /> RAG is active: memories are embedded and ranked by relevance before they are shared with the model.</div>
          </section>

          <section className={`rounded-3xl border p-5 shadow-sm sm:p-7 ${isDarkMode ? "border-white/10 bg-white/[0.04]" : "border-slate-200 bg-white/85"}`}>
            <div className="flex items-start justify-between gap-5"><div><h2 className={`text-xl font-semibold ${theme.textHeading}`}>Memory summary</h2><p className={`mt-1 text-sm leading-6 ${theme.textMuted}`}>Review, update, or remove what Companion AI has learned about you.</p></div><span className="rounded-full bg-[#6366F1]/10 px-3 py-1 text-xs font-semibold text-[#6366F1]">{activeMemories.length} saved</span></div>
            {isLoading ? <p className={`mt-8 text-sm ${theme.textMuted}`}>Loading your memories…</p> : activeMemories.length === 0 ? <div className={`mt-8 rounded-2xl border border-dashed p-7 text-center ${isDarkMode ? "border-white/15" : "border-slate-200"}`}><BookOpen size={28} className="mx-auto text-[#6366F1]" /><p className={`mt-3 font-medium ${theme.textHeading}`}>No saved memories yet</p><p className={`mt-1 text-sm ${theme.textMuted}`}>Tell Companion AI “remember this…” or add one below.</p></div> : <div className="mt-8 space-y-3">{activeMemories.map((memory) => <article key={memory.id} className={`rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${isDarkMode ? "border-white/10 bg-black/10" : "border-slate-100 bg-slate-50/70"}`}>{editingId === memory.id ? <div className="flex flex-col gap-3"><textarea value={editingText} onChange={(event) => setEditingText(event.target.value)} rows={3} className="w-full resize-none rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-indigo-100" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingId(null)} className="rounded-full px-3 py-2 text-xs text-slate-500 hover:bg-slate-200">Cancel</button><button type="button" disabled={isSaving} onClick={() => updateMemory(memory.id)} className="flex items-center gap-1 rounded-full bg-[#6366F1] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"><Check size={14} /> Save</button></div></div> : <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><p className={`text-sm leading-6 ${theme.textHeading}`}>{memory.content}</p><p className={`mt-2 text-[11px] ${theme.textMuted}`}>Saved {formatDate(memory.updated_at || memory.created_at)}</p></div><div className="flex shrink-0 items-center gap-1"><button type="button" aria-label="Edit memory" onClick={() => { setEditingId(memory.id); setEditingText(memory.content); }} className="rounded-lg p-2 text-slate-400 transition hover:bg-[#6366F1]/10 hover:text-[#6366F1]"><PencilSimple size={16} /></button><button type="button" aria-label="Delete memory" onClick={() => deleteMemory(memory.id)} className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"><TrashSimple size={16} /></button></div></div>}</article>)}</div>}
          </section>

          <section className={`rounded-3xl border p-5 shadow-sm sm:p-7 ${isDarkMode ? "border-white/10 bg-white/[0.04]" : "border-slate-200 bg-white/85"}`}><div className="flex items-center gap-2"><Plus size={20} className="text-[#6366F1]" /><h2 className={`text-xl font-semibold ${theme.textHeading}`}>Add a memory</h2></div><p className={`mt-1 text-sm ${theme.textMuted}`}>Add something you want Companion AI to keep in mind.</p><form onSubmit={addMemory} className="mt-5 space-y-3"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={1000} placeholder="For example: I prefer clear, simple explanations." className={`w-full resize-none rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10 ${isDarkMode ? "border-white/10 bg-black/10 text-white placeholder:text-slate-500" : "border-slate-200 bg-white text-slate-800 placeholder:text-slate-400"}`} /><div className="flex justify-end"><button type="submit" disabled={isSaving || !draft.trim()} className="flex items-center justify-center gap-2 rounded-full bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5558df] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={17} /> {isSaving ? "Saving…" : "Save memory"}</button></div></form></section>
          {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}
          <p className={`text-center text-xs leading-5 ${theme.textMuted}`}>You can ask Companion AI to remember, update, or forget something at any time. Sensitive credentials are never saved.</p>
        </main>
      </div>
    </div>
  );
}
