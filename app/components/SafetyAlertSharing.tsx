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

  return <details className="rounded-2xl border border-[#e7e5ef] bg-white/85 px-4 py-3 text-xs text-[#686b7b] shadow-sm">
    <summary className="cursor-pointer select-none font-semibold text-[#53566a]">Counselor safety alert sharing: {loading ? "Loading…" : enabled ? "On" : "Off"}</summary>
    <p className="mt-2 leading-5">If enabled, an urgent safety signal or 3 safety signals within 7 days can create an alert for your currently assigned counselor. The alert contains only a category and date/count; it never includes your chat, message text, or matched words. This is optional and you can turn it off anytime.</p>
    <button type="button" disabled={loading || saving} onClick={() => void update(!enabled)} className="mt-3 min-h-9 rounded-lg bg-[#eef1ff] px-3 font-semibold text-[#504acb] disabled:opacity-50">
      {saving ? "Saving…" : enabled ? "Turn sharing off" : "I agree, turn sharing on"}
    </button>
    {error && <p role="alert" className="mt-2 text-rose-700">{error}</p>}
  </details>;
}
