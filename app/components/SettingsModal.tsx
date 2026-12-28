"use client";

import { useEffect, useState } from "react";
import { BookOpen, Check, MagnifyingGlass, Plus, TrashSimple, ToggleLeft, ToggleRight, X } from "@phosphor-icons/react";
import { LoadingIcon } from "./LoadingIcon";
import { ContactDetails } from "./ContactDetails";
import MemorySummary from "./MemorySummary";
import { genderOptions, goalOptions, mentalHistoryOptions, toggleGoal, toggleMentalHistory, type OnboardingProfile } from "../lib/onboardingProfile";

type Memory = { id: string; content: string; updated_at: string; created_at: string };
type Preferences = OnboardingProfile & {
  memory_enabled: boolean;
  display_name: string;
  occupation: string;
  about_user: string;
  custom_instructions: string;
};

const emptyPreferences: Preferences = {
  memory_enabled: true,
  display_name: "",
  occupation: "",
  about_user: "",
  custom_instructions: "",
  age: null,
  gender: null,
  mental_history: [],
  goals: [],
};

type SettingsTab = "details" | "about" | "style" | "memories";
type SettingsModalProps = { onClose: () => void; startTab?: SettingsTab };

export default function SettingsModal({ onClose, startTab = "details" }: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(startTab);
  const [preferences, setPreferences] = useState<Preferences>(emptyPreferences);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryDraft, setMemoryDraft] = useState("");
  const [memorySearch, setMemorySearch] = useState("");
  // False when the onboarding answers could not be read, so they are not saved over.
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/ai/preferences", { cache: "no-store" }),
      fetch("/api/memories", { cache: "no-store" }),
    ]).then(async ([preferencesResponse, memoriesResponse]) => {
      const preferencesPayload = await preferencesResponse.json().catch(() => ({}));
      const memoriesPayload = await memoriesResponse.json().catch(() => ({}));
      if (cancelled) return;
      const failures: string[] = [];
      if (preferencesResponse.ok) {
        setPreferences((current) => ({ ...current, ...(preferencesPayload.preferences || {}) }));
        setProfileLoaded(Array.isArray(preferencesPayload.preferences?.mental_history));
      } else failures.push(`Profile settings: ${preferencesPayload.error || `request failed (${preferencesResponse.status})`}`);
      if (memoriesResponse.ok) setMemories(memoriesPayload.memories || []);
      else failures.push(`Saved memories: ${memoriesPayload.error || `request failed (${memoriesResponse.status})`}`);
      if (failures.length) setError(failures.join(" "));
    }).catch((loadError) => {
      if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Could not load your settings.");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const update = <Key extends keyof Preferences>(key: Key, value: Preferences[Key]) => {
    setStatus("");
    setPreferences((current) => ({ ...current, [key]: value }));
  };

  const savePreferences = async () => {
    setSaving(true);
    setError("");
    const response = await fetch("/api/ai/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        display_name: preferences.display_name,
        occupation: preferences.occupation,
        about_user: preferences.about_user,
        custom_instructions: preferences.custom_instructions,
        ...(profileLoaded ? {
          age: preferences.age,
          gender: preferences.gender,
          mental_history: preferences.mental_history,
          goals: preferences.goals,
        } : {}),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) setError(payload.error || "Could not save your settings.");
    else {
      setPreferences((current) => ({ ...current, ...(payload.preferences || {}) }));
      setStatus("Saved");
    }
    setSaving(false);
  };

  const toggleMemory = async () => {
    const memory_enabled = !preferences.memory_enabled;
    update("memory_enabled", memory_enabled);
    const response = await fetch("/api/ai/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memory_enabled }) });
    if (!response.ok) {
      update("memory_enabled", !memory_enabled);
      setError("Could not update memory settings.");
    }
  };

  const addMemory = async () => {
    if (!memoryDraft.trim()) return;
    setSaving(true);
    const response = await fetch("/api/memories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: memoryDraft.trim() }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) setError(payload.error || "Could not save memory.");
    else { setMemories((current) => [payload.memory, ...current.filter((memory) => memory.id !== payload.memory.id)]); setMemoryDraft(""); }
    setSaving(false);
  };

  const deleteMemory = async (id: string) => {
    const response = await fetch(`/api/memories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (response.ok) setMemories((current) => current.filter((memory) => memory.id !== id));
    else setError("Could not delete memory.");
  };

  const filteredMemories = memories.filter((memory) =>
    memory.content.toLowerCase().includes(memorySearch.trim().toLowerCase())
  );

  const inputClass = "mt-2 w-full rounded-xl border border-[#e5e5eb] bg-white px-3.5 py-3 text-sm text-[#252635] outline-none transition placeholder:text-[#a4a4af] focus:border-[#8e88df] focus:ring-4 focus:ring-[#8e88df]/10";
  const chipClass = (active: boolean) => `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${active ? "border-[#6259d8] bg-[#f0efff] font-semibold text-[#5148c7]" : "border-[#e5e5eb] bg-white text-[#5f606d] hover:border-[#b9b5ea]"}`;
  const tabClass = (active: boolean) => `shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition ${active ? "bg-[#f0efff] font-semibold text-[#5148c7]" : "text-[#777783] hover:bg-[#f7f7fa] hover:text-[#30313e]"}`;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#20212b]/35 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="personalization-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="flex max-h-[min(760px,calc(100dvh-32px))] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#e3e3e8] bg-white shadow-[0_24px_80px_rgba(31,32,48,0.2)]">
        <header className="flex items-center justify-between border-b border-[#ededf1] px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f0efff] text-[#6259d8]"><BookOpen size={21} weight="duotone" /></span><div><h2 id="personalization-title" className="text-lg font-semibold tracking-tight text-[#202130]">Settings</h2><p className="text-xs text-[#8c8c97]">Your details, and what Proxima knows about you.</p></div></div>
          <button type="button" onClick={onClose} aria-label="Close settings" className="rounded-lg p-2 text-[#777783] transition hover:bg-[#f4f4f7] hover:text-[#252635]"><X size={21} /></button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#ededf1] p-3 sm:w-48 sm:flex-col sm:border-b-0 sm:border-r sm:p-4" aria-label="Settings sections">
            <p className="hidden px-3 pb-1 text-xs font-semibold text-[#6b6b78] sm:block">Your account</p>
            <button type="button" data-guide="tab-details" aria-pressed={tab === "details"} className={tabClass(tab === "details")} onClick={() => setTab("details")}>My details</button>
            <p className="hidden px-3 pb-1 pt-4 text-xs font-semibold text-[#6b6b78] sm:block">Proxima&apos;s memory</p>
            <button type="button" data-guide="tab-about" aria-pressed={tab === "about"} className={tabClass(tab === "about")} onClick={() => setTab("about")}>About you</button>
            <button type="button" data-guide="tab-style" aria-pressed={tab === "style"} className={tabClass(tab === "style")} onClick={() => setTab("style")}>Response style</button>
            <button type="button" data-guide="tab-memories" aria-pressed={tab === "memories"} className={tabClass(tab === "memories")} onClick={() => setTab("memories")}>Saved memories</button>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            {tab === "details" ? <ContactDetails /> : loading ? <LoadingIcon label="Loading your settings…" /> : <>
              {tab === "about" && <div className="space-y-5"><div><h3 className="text-xl font-semibold tracking-tight text-[#202130]">About you</h3><p className="mt-1 text-sm leading-6 text-[#777783]">Your sign-up answers are filled in here. JomLuah uses this page to guide its replies, and you can change it any time.</p></div><div data-guide="about-fields" className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-[#444552]">Your name<input value={preferences.display_name} onChange={(event) => update("display_name", event.target.value)} maxLength={120} placeholder="What should I call you? e.g. Maya" className={inputClass} /></label><label className="text-sm font-medium text-[#444552]">Occupation or study<input value={preferences.occupation} onChange={(event) => update("occupation", event.target.value)} maxLength={160} placeholder="e.g. final-year psychology student" className={inputClass} /></label>{profileLoaded && <><label className="text-sm font-medium text-[#444552]">Age<input type="number" min={1} max={120} value={preferences.age ?? ""} onChange={(event) => update("age", event.target.value === "" ? null : Number(event.target.value))} placeholder="e.g. 22" className={inputClass} /></label><label className="text-sm font-medium text-[#444552]">Gender<select value={preferences.gender ?? ""} onChange={(event) => update("gender", event.target.value || null)} className={inputClass}><option value="">Rather not say</option>{genderOptions.map((option) => <option key={option} value={option}>{option}</option>)}</select></label></>}</div>{profileLoaded && <><fieldset><legend className="text-sm font-medium text-[#444552]">Mental health history</legend><div className="mt-2 flex flex-wrap gap-2">{mentalHistoryOptions.map((option) => { const selected = preferences.mental_history.includes(option); return <button key={option} type="button" aria-pressed={selected} onClick={() => update("mental_history", toggleMentalHistory(preferences.mental_history, option))} className={chipClass(selected)}>{selected && <Check size={13} weight="bold" />}{option}</button>; })}</div></fieldset><fieldset><legend className="text-sm font-medium text-[#444552]">Your goals</legend><div className="mt-2 flex flex-wrap gap-2">{goalOptions.map((option) => { const selected = preferences.goals.includes(option); return <button key={option} type="button" aria-pressed={selected} onClick={() => update("goals", toggleGoal(preferences.goals, option))} className={chipClass(selected)}>{selected && <Check size={13} weight="bold" />}{option}</button>; })}</div></fieldset></>}<label className="block text-sm font-medium text-[#444552]">More about you<textarea value={preferences.about_user} onChange={(event) => update("about_user", event.target.value)} maxLength={1200} rows={5} placeholder="For example: I enjoy quiet cafés, weekend hikes, and practical advice when I feel stuck." className={`${inputClass} resize-y`} /></label></div>}
              {tab === "style" && <div className="space-y-5"><div><h3 className="text-xl font-semibold tracking-tight text-[#202130]">Response style</h3><p className="mt-1 text-sm leading-6 text-[#777783]">Tell JomLuah what kind of tone, language, and guidance works best for you.</p></div><label data-guide="style-field" className="block text-sm font-medium text-[#444552]">How should JomLuah talk to you?<textarea value={preferences.custom_instructions} onChange={(event) => update("custom_instructions", event.target.value)} maxLength={2000} rows={9} placeholder="For example: Be warm but honest. Keep replies concise, use simple language, and ask one gentle follow-up question before offering advice." className={`${inputClass} resize-y`} /></label><div data-guide="memory-switch" className="flex items-center justify-between rounded-xl border border-[#ededf1] px-4 py-3"><div><p className="text-sm font-medium text-[#30313e]">Use saved memory</p><p className="mt-1 text-xs text-[#898994]">Use relevant memories, journal entries and your recent chats in future replies.</p></div><button type="button" aria-label="Toggle saved memory" onClick={() => void toggleMemory()} className="text-[#6259d8]">{preferences.memory_enabled ? <ToggleRight size={39} weight="fill" /> : <ToggleLeft size={39} />}</button></div></div>}
              {tab === "memories" && <div className="space-y-5">
                <div><h3 className="text-xl font-semibold tracking-tight text-[#202130]">Saved memories</h3><p className="mt-1 text-sm leading-6 text-[#777783]">What you asked Proxima to remember. Remove anything you like.</p></div>
                <MemorySummary memories={memories} enabled={preferences.memory_enabled} />
                {memories.length > 5 && <label className="flex items-center gap-2 rounded-xl border border-[#e5e5eb] bg-white px-3.5 py-2.5 text-sm text-[#444552] focus-within:border-[#8e88df] focus-within:ring-4 focus-within:ring-[#8e88df]/10"><MagnifyingGlass size={17} className="shrink-0 text-[#9999a3]" /><input value={memorySearch} onChange={(event) => setMemorySearch(event.target.value)} placeholder="Search saved memories" aria-label="Search saved memories" className="w-full bg-transparent outline-none placeholder:text-[#a4a4af]" /></label>}
                <ul data-guide="saved-memories" className="grid gap-3 sm:grid-cols-2" aria-label="Saved memories list">
                  {memories.length > 0 && filteredMemories.length === 0 && <li className="rounded-xl border border-dashed border-[#dedee5] px-4 py-6 text-center text-sm text-[#8c8c97] sm:col-span-2">No memories match “{memorySearch}”.</li>}
                  {filteredMemories.map((memory) => <li key={memory.id} className="flex flex-col rounded-2xl bg-[#f6f5ff] p-4">
                    <p className="max-h-36 flex-1 overflow-y-auto text-sm leading-6 text-[#2f2a5a] scrollbar-thin">{memory.content}</p>
                    <div className="mt-2 flex items-center justify-between"><span className="text-xs text-[#8a86b0]">{new Date(memory.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" })}</span><button type="button" onClick={() => void deleteMemory(memory.id)} aria-label="Delete memory" title="Delete" className="-mb-1 -mr-1 rounded-lg p-1.5 text-[#8a86b0] hover:bg-rose-50 hover:text-rose-500"><TrashSimple size={16} /></button></div>
                  </li>)}
                </ul>
                <form onSubmit={(event) => { event.preventDefault(); void addMemory(); }} className="flex items-end gap-2">
                  <label className="min-w-0 flex-1 text-sm font-medium text-[#444552]">Add a memory<input value={memoryDraft} onChange={(event) => setMemoryDraft(event.target.value)} placeholder="e.g. I like short answers." className={inputClass} /></label>
                  <button type="submit" disabled={saving || !memoryDraft.trim()} className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#635bdf] px-4 text-sm font-semibold text-white transition hover:bg-[#524ac9] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {saving ? "Saving…" : "Save"}</button>
                </form>
              </div>}
            </>}
            {tab !== "details" && error && <p role="alert" className="mt-5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          </div>
        </div>

        {tab !== "details" && tab !== "memories" && <footer className="flex items-center justify-between border-t border-[#ededf1] px-5 py-3.5 sm:px-7"><p className="text-xs text-[#8b8b96]">{status || "Changes are saved to your account."}</p><button type="button" onClick={() => void savePreferences()} disabled={saving || loading} className="inline-flex items-center gap-2 rounded-xl bg-[#635bdf] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#524ac9] disabled:cursor-wait disabled:opacity-50"><Check size={16} /> {saving ? "Saving…" : "Save changes"}</button></footer>}
      </section>
    </div>
  );
}
