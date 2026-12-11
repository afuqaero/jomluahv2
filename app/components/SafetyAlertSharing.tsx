"use client";

import { useEffect, useState } from "react";

export default function SafetyAlertSharing() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/wellbeing/safety-alert-consent", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Settings could not be loaded.");
        if (!cancelled) setEnabled(result.consent?.share_enabled === true);
      })
      .catch((cause) => { if (!cancelled) setError(cause instanceof Error ? cause.message : "Settings could not be loaded."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const update = async (nextEnabled: boolean) => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/wellbeing/safety-alert-consent", { method: nextEnabled ? "PUT" : "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Settings could not be saved.");
      setEnabled(nextEnabled);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Settings could not be saved.");
    } finally { setSaving(false); }
  };

  return (
    <section aria-labelledby="safety-sharing-title" className="rounded-2xl border border-[#e7e5ef] bg-white/90 p-4 text-sm text-[#53566a] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="safety-sharing-title" className="font-semibold">Share safety alerts with my counselor</h2>
          <p className="mt-1 text-xs font-medium text-[#686b7b]" role="status">
            {loading ? "Checking your setting…" : enabled ? "Sharing is on" : "Sharing is off"}
          </p>
        </div>
        <button
          type="button"
          disabled={loading || saving}
          aria-pressed={enabled}
          onClick={() => void update(!enabled)}
          className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${enabled ? "border border-[#d9e2f2] bg-white text-[#3454a1] hover:bg-[#f4f7ff]" : "bg-[#504acb] text-white hover:bg-[#4039b5]"}`}
        >
          {saving ? "Saving…" : enabled ? "Turn sharing off" : "I agree, turn sharing on"}
        </button>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#686b7b]">
        If you turn this on, an urgent safety signal or 3 safety signals within 7 days may alert your currently assigned counselor. Alerts show only a category and date/count—never your chat, message text, or matched words. You can turn sharing off anytime.
      </p>
      {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
    </section>
  );
}
