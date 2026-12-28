"use client";

import { useEffect, useState } from "react";

type Month = { month: string; label: string; averageMood: number | null; checkinCount: number };
type Trends = { months: Month[]; improvingClients: number; clientsWithData: number };

export function CounselorTrends() {
  const [range, setRange] = useState(6);
  const [trends, setTrends] = useState<Trends | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/counselor/trends?months=${range}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Mood trends could not be loaded.");
        setTrends(data as Trends);
        setError("");
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Mood trends could not be loaded.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    };
    void load();
    return () => controller.abort();
  }, [range]);

  const months = trends?.months ?? [];
  const known = months.flatMap((month) => month.averageMood === null ? [] : [month.averageMood]);
  const change = known.length >= 2 ? known[known.length - 1] - known[0] : null;
  const total = months.reduce((sum, month) => sum + month.checkinCount, 0);

  return <section className="min-w-0 rounded-2xl border border-[#e4e2fb] bg-white p-5 sm:p-6" aria-labelledby="client-trends-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="client-trends-title" className="text-xl font-extrabold">Average mood by month</h2><p className="mt-1 text-sm text-[#5b6278]">All your students together, from 0 (low) to 100 (happy)</p></div>
      <label><span className="sr-only">Trend date range</span><select value={range} onChange={(event) => { setRange(Number(event.target.value)); setLoading(true); }} className="min-h-11 rounded-xl border border-[#e4e2fb] bg-white px-3 text-sm font-semibold text-[#3c3489] outline-none focus:border-[#635bdf]"><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></select></label>
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    {loading ? <p role="status" className="py-20 text-center text-sm text-[#5b6278]">Loading mood trends…</p> : !error && !total ? <p className="py-20 text-center text-sm text-[#5b6278]">No mood check-ins in this period.</p> : !error && <>
      <ol className="mt-6 flex h-52 items-stretch gap-2 sm:gap-3">{months.map((month) => <li key={month.month} title={`${month.label}: ${month.averageMood ?? "no"} average, ${month.checkinCount} check-ins`} className="flex min-w-0 flex-1 flex-col items-center">
        <span className="flex w-full flex-1 flex-col items-center justify-end border-b border-[#d9d6f3]"><span className="mb-1 text-[13px] font-bold">{month.averageMood ?? ""}</span>{month.averageMood !== null && <span aria-hidden="true" className="w-full max-w-10 rounded-t bg-[#635bdf]" style={{ height: `${Math.max(2, month.averageMood * 0.8)}%` }} />}</span>
        <span className="mt-2 text-[13px] font-semibold">{month.label}</span><span className="text-xs text-[#5b6278]">{month.checkinCount}<span className="sr-only"> check-ins</span></span>
      </li>)}</ol>
      <p className="mt-1 text-xs text-[#5b6278]">The small number under each month is how many check-ins it had.</p>
      <p className="mt-4 border-t border-[#eeedf8] pt-4 text-sm leading-6 text-[#40435a]">{change === null ? "One month of check-ins so far, so there is no change to show yet." : change === 0 ? "Average mood is the same as in the first month shown." : `Average mood is ${Math.abs(change)} points ${change > 0 ? "higher" : "lower"} than in the first month shown.`} {trends!.clientsWithData > 0 && `${trends!.improvingClients} of ${trends!.clientsWithData} students with check-ins improved.`}</p>
    </>}
  </section>;
}
