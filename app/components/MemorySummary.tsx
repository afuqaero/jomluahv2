"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

type Memory = { id: string; content: string; updated_at: string };

/** What Proxima knows, in a few sentences, above the saved items. */
export default function MemorySummary({ memories, enabled }: { memories: Memory[]; enabled: boolean }) {
  // Written again when the list changes.
  const key = memories.map((memory) => `${memory.id}:${memory.updated_at}`).join("|");
  const [result, setResult] = useState<{ key: string; text: string } | null>(null);

  useEffect(() => {
    if (!key || !enabled) return;
    const controller = new AbortController();
    void fetch("/api/memories/summary", { method: "POST", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        setResult({ key, text: response.ok && payload.summary ? payload.summary : payload.error || "The summary is not ready. Your memories are still below." });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, text: "The summary is not ready. Your memories are still below." }); });
    return () => controller.abort();
  }, [key, enabled]);

  const count = `${memories.length} saved ${memories.length === 1 ? "memory" : "memories"}`;
  const text = !enabled ? "Saved memory is switched off, so Proxima is not using these. You can turn it on in Response style."
    : !memories.length ? "Proxima does not remember anything yet. In chat, try: remember that I like short answers."
    : result?.key === key ? result.text : "";

  return (
    <div className="flex items-start gap-4 rounded-2xl bg-[#5f57d9] p-5 text-white">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white/75">What Proxima knows about you</p>
        {text ? <p className="mt-2 text-[15px] leading-7">{text}</p> : <div role="status" aria-label="Writing your summary" className="mt-3 space-y-2.5"><span className="block h-3 w-full animate-pulse rounded-full bg-white/30" /><span className="block h-3 w-11/12 animate-pulse rounded-full bg-white/30" /><span className="block h-3 w-2/3 animate-pulse rounded-full bg-white/30" /></div>}
        {memories.length > 0 && <p className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">{count}</p>}
      </div>
      <Image src="/assets/guide/star-heart.webp" alt="" width={403} height={480} unoptimized className="hidden h-auto w-20 shrink-0 sm:block" />
    </div>
  );
}
