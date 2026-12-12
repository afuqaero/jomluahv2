"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, RefreshCw } from "lucide-react";

type SafetyAlert = {
  alert_id: string;
  student_id: string;
  student_name: string | null;
  occurrence_count: number;
  first_occurred_at: string;
  last_occurred_at: string;
};

export function CounselorAlerts() {
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAlerts = useCallback(async () => {
    try {
      const response = await fetch("/api/counselor/alerts", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Alerts could not be loaded.");
      setAlerts((result.alerts ?? []) as SafetyAlert[]);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Alerts could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadAlerts(), 0);
    const timer = window.setInterval(() => void loadAlerts(), 30_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadAlerts]);

  async function acknowledge(alertId: string) {
    setBusyId(alertId);
    setError("");
    try {
      const response = await fetch("/api/counselor/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Alert could not be acknowledged.");
      setAlerts((current) => current.filter((alert) => alert.alert_id !== alertId));
    } catch (ackError) {
      setError(ackError instanceof Error ? ackError.message : "Alert could not be acknowledged.");
    } finally {
      setBusyId("");
    }
  }

  if (loading && !alerts.length) return <p role="status" className="mb-5 text-sm text-[#687898]">Loading safety alerts…</p>;

  return <section aria-labelledby="safety-alerts-title" className="mb-6 rounded-2xl border border-rose-200 bg-white p-5 shadow-[0_4px_20px_rgba(50,80,130,0.04)] sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600"><BellRing size={20} /></span><div><h2 id="safety-alerts-title" className="text-lg font-extrabold">Safety alerts</h2><p className="text-xs text-[#687898]">Possible suicide risk for assigned students. Review each alert with the student. No chat or diary text is shown.</p></div></div>
      <button type="button" onClick={() => void loadAlerts()} aria-label="Refresh safety alerts" className="grid h-10 w-10 place-items-center rounded-lg text-[#687898] hover:bg-[#f5f8ff]"><RefreshCw size={16} /></button>
    </div>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {!error && alerts.length === 0 ? <p className="mt-4 rounded-xl bg-[#f7f9fd] px-4 py-5 text-sm text-[#687898]">No open safety alerts.</p> : null}
    {alerts.length > 0 && <ul className="mt-4 divide-y divide-rose-100">{alerts.map((alert) => <li key={alert.alert_id} className="flex flex-wrap items-center gap-3 py-4 first:pt-1 last:pb-0"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-rose-50 text-xs font-bold text-rose-700">!</span><div className="min-w-0 flex-1"><p className="text-sm font-bold">{alert.student_name || "Student"}</p><p className="text-sm text-rose-700">Possible suicide risk</p><p className="mt-0.5 text-xs text-[#7887a4]">{new Date(alert.last_occurred_at).toLocaleString("en-MY")} · {alert.occurrence_count} alert{alert.occurrence_count === 1 ? "" : "s"}</p></div><button type="button" onClick={() => void acknowledge(alert.alert_id)} disabled={busyId === alert.alert_id} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#dfe8f7] px-3 text-xs font-semibold text-[#506184] hover:bg-[#f5f8ff] disabled:opacity-50"><Check size={15} /> Acknowledge</button></li>)}</ul>}
  </section>;
}
