"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppTheme } from "../components/useAppTheme";
import AppSidebar, { MobileBottomNav, MobileLogoutButton } from "../components/AppSidebar";
import { neon } from "../lib/neonClient";
import { decryptJournalImages, restoreChatEncryptionKey } from "../lib/chatEncryption";
import type { ThrowbackEntry } from "../lib/throwback";
import ThrowbackFeed from "./ThrowbackFeed";

type DbEntry = { id: string; timestamp: string; title: string; mood: string; excerpt?: string | null; tags?: string[] | null; images?: string[] | null };

export default function MemoriesPage() {
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isSidebarCollapsed, setIsSidebarCollapsed, theme } = useAppTheme();
  const [entries, setEntries] = useState<ThrowbackEntry[]>([]);
  const [now] = useState(() => Date.now());
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data: { session } } = await neon.auth.getSession();
      if (!session) { router.replace("/login"); return; }
      if (!(await restoreChatEncryptionKey(session.user.id))) {
        const returnPath = `${window.location.pathname}${window.location.search}`;
        router.replace(`/login?reason=private-history&redirectTo=${encodeURIComponent(returnPath)}`);
        return;
      }
      const { data, error } = await neon.from("journal_entries").select("*").order("timestamp", { ascending: false });
      if (error) throw error;
      const loaded = await Promise.all((data as DbEntry[] ?? []).map(async (entry) => ({
        id: entry.id,
        timestamp: new Date(entry.timestamp).getTime(),
        title: entry.title,
        mood: entry.mood,
        excerpt: entry.excerpt || "",
        tags: entry.tags || [],
        images: await decryptJournalImages(session.user.id, entry.images || []),
      })));
      if (cancelled) return;
      setEntries(loaded);
      setStatus("ready");
    };
    load().catch((error) => {
      console.error("Could not load memories:", error);
      if (!cancelled) setStatus("failed");
    });
    return () => { cancelled = true; };
  }, [router]);

  return (
    <div className="flex min-h-screen bg-white font-sans text-[#2f2873] antialiased">
      <AppSidebar isDarkMode={isDarkMode} onToggleDarkMode={() => setIsDarkMode(!isDarkMode)} isSidebarCollapsed={isSidebarCollapsed} onToggleSidebarCollapsed={() => setIsSidebarCollapsed(!isSidebarCollapsed)} isSidebarOpen={false} onCloseSidebar={() => {}} theme={theme} />
      <div className="relative min-w-0 flex-1">
        <div className="flex justify-end bg-[#635bdf] px-4 pt-3 lg:hidden"><MobileLogoutButton /></div>
        <MobileBottomNav />
        <main className="pb-28 lg:pb-12">
          {status === "loading" ? (
            <p className="tb-status" role="status">Finding your memories…</p>
          ) : status === "failed" ? (
            <div className="tb-status" role="alert">
              <p>Your memories could not be loaded right now.</p>
              <button type="button" className="tb-button" onClick={() => window.location.reload()}>Try again</button>
            </div>
          ) : <ThrowbackFeed entries={entries} now={now} />}
        </main>
      </div>
    </div>
  );
}
