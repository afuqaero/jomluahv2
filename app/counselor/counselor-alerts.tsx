"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, BellRinging, CalendarBlank, CaretDown, Check, Phone, Warning } from "@phosphor-icons/react";
import { alertSteps, contactLabels, describeEvent, isClosed, outcomeLabels, resolutionLabels, type AlertCase, type AlertUpdate, type ContactOutcome, type ContactWith, type Resolution } from "../lib/alertCases";
import { dayStamp, longDate, shortDate } from "../lib/moodSummary";
import { formatPhone } from "../lib/studentDetails";

const when = (value: string) => new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const field = "mt-1.5 w-full rounded-xl border border-[#e4e2fb] bg-white px-3.5 py-3 text-base text-[#1e1b4b] outline-none placeholder:text-[#777c96] focus:border-[#635bdf] sm:text-sm";

/** One place loads and changes the alerts, so the dashboard and a student's page always agree. */
export function useAlertCases() {
  const [alerts, setAlerts] = useState<AlertCase[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const response = await fetch("/api/counselor/alerts", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Alerts could not be loaded.");
      setAlerts((result.alerts ?? []) as AlertCase[]);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Alerts could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void reload(), 0);
    const timer = window.setInterval(() => void reload(), 30_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [reload]);

  /** Resolves with an error message, or an empty string when the change is saved. */
  const update = useCallback(async (alertId: string, change: AlertUpdate) => {
    try {
      const response = await fetch("/api/counselor/alerts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ alertId, ...change }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return String(result.error || "The alert could not be updated. Please try again.");
      await reload();
      return "";
    } catch {
      return "The alert could not be updated. Check your connection and try again.";
    }
  }, [reload]);

  return { alerts, error, loading, reload, update };
}

export type AlertCases = ReturnType<typeof useAlertCases>;

function Steps({ alert }: { alert: AlertCase }) {
  const at = alertSteps.findIndex(([status]) => status === alert.status);
  return <ol className="grid grid-cols-4 gap-1.5" aria-label="Progress">{alertSteps.map(([status, label], index) => {
    const done = index <= at;
    return <li key={status} aria-current={index === at ? "step" : undefined}><span className={`block h-1.5 rounded-full ${done ? alert.status === "open" ? "bg-rose-600" : "bg-[#635bdf]" : "bg-[#e9e8f4]"}`} /><span className={`mt-1.5 block text-[13px] ${index === at ? "font-bold text-[#1e1b4b]" : "text-[#5b6278]"}`}>{label}</span></li>;
  })}</ol>;
}

function Choices<Key extends string>({ legend, options, value, onChange, disabled }: { legend: string; options: Record<Key, string>; value: Key | ""; onChange: (value: Key) => void; disabled?: (key: Key) => boolean }) {
  return <fieldset><legend className="text-sm font-semibold">{legend}</legend><div className="mt-2 flex flex-wrap gap-2">{(Object.entries(options) as [Key, string][]).map(([key, label]) => <button key={key} type="button" aria-pressed={value === key} disabled={disabled?.(key)} onClick={() => onChange(key)} className={`min-h-11 rounded-xl border px-3.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${value === key ? "border-[#635bdf] bg-[#f0efff] font-bold text-[#5148cf]" : "border-[#e4e2fb] bg-white text-[#40435a] hover:border-[#b9b5ea]"}`}>{label}</button>)}</div></fieldset>;
}

export function AlertCaseCard({ alert, update, onOpenStudent, startOpen = false }: { alert: AlertCase; update: AlertCases["update"]; onOpenStudent?: (id: string) => void; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [form, setForm] = useState<"" | "contact" | "note" | "resolve">("");
  const [contactWith, setContactWith] = useState<ContactWith | "">("");
  const [outcome, setOutcome] = useState<ContactOutcome | "">("");
  const [resolution, setResolution] = useState<Resolution | "">("");
  const [note, setNote] = useState("");
  const [followUpOn, setFollowUpOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const closed = isClosed(alert.status);
  const spoken = alert.status === "contacted";
  const name = alert.student_name || "Student";

  const send = async (change: AlertUpdate) => {
    setBusy(true);
    setError("");
    const failed = await update(alert.alert_id, change);
    setBusy(false);
    if (failed) { setError(failed); return; }
    if (change.action === "seen") return;
    setForm(""); setNote(""); setFollowUpOn(""); setContactWith(""); setOutcome(""); setResolution("");
  };
  const show = (next: typeof form, person: ContactWith | "" = "") => { setError(""); setForm(next); setFollowUpOn(""); setContactWith(person); setOutcome(""); setResolution(""); };
  const toggle = () => {
    setOpen(!open);
    if (!open && alert.status === "open") void send({ action: "seen" });
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (form === "contact") {
      if (!contactWith || !outcome) return setError("Choose who you contacted and what happened.");
      void send({ action: "contact", contactWith, outcome, note, followUpOn: followUpOn || null });
    } else if (form === "resolve") {
      if (!resolution) return setError("Choose how it ended.");
      if (!note.trim()) return setError("Write a short note about how it ended.");
      void send({ action: "resolve", resolution, note });
    } else if (!note.trim()) setError("Write a note first.");
    else void send({ action: "note", note, followUpOn: followUpOn || null });
  };

  const people = [["student", name, "Student", alert.student_phone], ["guardian", alert.guardian_name, alert.guardian_relationship, alert.guardian_phone]] as const;

  return <article className={`rounded-2xl border bg-white ${alert.status === "open" ? "border-rose-300" : "border-[#e4e2fb]"}`}>
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="flex items-center gap-2 text-base font-extrabold">{alert.status === "open" && <Warning size={18} weight="fill" className="shrink-0 text-rose-600" />}<span className="min-w-0 break-words">{name}</span></h3>
          <p className={`mt-0.5 text-sm font-semibold ${closed ? "text-[#5b6278]" : "text-rose-700"}`}>{alert.status === "resolved" && alert.resolution ? resolutionLabels[alert.resolution] : alert.status === "acknowledged" ? "Acknowledged, no follow-up recorded" : "Possible suicide risk"}</p>
          <p className="mt-0.5 text-[13px] text-[#5b6278]">{closed && alert.closed_at ? `Closed ${when(alert.closed_at)}` : `Latest signal ${when(alert.last_occurred_at)}`}{alert.occurrence_count > 1 ? `, ${alert.occurrence_count} signals` : ""}</p>
          {!closed && alert.follow_up_on && <p className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] font-bold ${alert.follow_up_on <= dayStamp(new Date()) ? "bg-amber-100 text-amber-900" : "bg-[#f0efff] text-[#5148cf]"}`}><CalendarBlank size={15} weight="bold" />{alert.follow_up_on < dayStamp(new Date()) ? "Follow-up overdue, " : alert.follow_up_on === dayStamp(new Date()) ? "Follow up today, " : "Follow up on "}{shortDate(alert.follow_up_on)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenStudent && <button type="button" onClick={() => onOpenStudent(alert.student_id)} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#5148cf] hover:bg-[#f0efff]">View student</button>}
          <button type="button" aria-expanded={open} onClick={toggle} className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${alert.status === "open" && !open ? "bg-rose-600 text-white hover:bg-rose-700" : "border border-[#e4e2fb] text-[#3c3489] hover:border-[#635bdf]"}`}>{open ? "Hide" : closed ? "View history" : alert.status === "open" ? "Open alert" : "Continue"}<CaretDown size={14} weight="bold" className={open ? "rotate-180" : ""} /></button>
        </div>
      </div>
      {alert.status !== "acknowledged" && <div className="mt-4"><Steps alert={alert} /></div>}
    </div>

    {open && <div className="grid gap-6 border-t border-[#eeedf8] p-4 sm:p-5 lg:grid-cols-2">
      {!closed && <div className="min-w-0 space-y-5">
        <div><h4 className="text-sm font-extrabold">Contact</h4><ul className="mt-2 space-y-2.5">{people.map(([key, person, relation, phone]) => <li key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f7f6ff] p-3"><span className="min-w-0"><strong className="block break-words text-sm">{person || (key === "guardian" ? "Guardian" : "Student")}</strong><span className="text-[13px] text-[#5b6278]">{relation || "Not shared"}</span></span>{phone ? <a href={`tel:${phone}`} onClick={() => show("contact", key)} aria-label={`Call ${person}, ${formatPhone(phone)}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#635bdf] px-4 text-sm font-bold text-white hover:bg-[#5148cf]"><Phone size={16} weight="fill" />{formatPhone(phone)}</a> : <span className="text-[13px] text-[#5b6278]">No number</span>}</li>)}</ul><p className="mt-2.5 text-[13px] leading-5 text-[#5b6278]">If the student is in danger now, call 999.</p></div>

        {!form && <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => show("contact")} className="min-h-11 rounded-xl bg-[#f0efff] px-4 text-sm font-bold text-[#5148cf] hover:bg-[#e4e2fb]">Record a contact</button>
          <button type="button" onClick={() => show("note")} className="min-h-11 rounded-xl border border-[#e4e2fb] px-4 text-sm font-bold text-[#3c3489] hover:border-[#635bdf]">Add a note</button>
          <button type="button" onClick={() => show("resolve")} className="min-h-11 rounded-xl border border-[#e4e2fb] px-4 text-sm font-bold text-[#3c3489] hover:border-[#635bdf]">Resolve</button>
        </div>}
        {form && <form onSubmit={submit} className="space-y-4 rounded-xl border border-[#e4e2fb] p-4">
          {form === "contact" && <><Choices legend="Who did you contact?" options={contactLabels} value={contactWith} onChange={setContactWith} /><Choices legend="What happened?" options={outcomeLabels} value={outcome} onChange={setOutcome} /></>}
          {form === "resolve" && <><Choices legend="How did it end?" options={resolutionLabels} value={resolution} onChange={setResolution} disabled={(key) => key !== "false_alarm" && !spoken} />{!spoken && <p className="text-[13px] leading-5 text-[#5b6278]">Record that you spoke to someone before you mark the student as safe or referred.</p>}</>}
          <label className="block text-sm font-semibold">{form === "contact" ? "Note (optional)" : "Note"}<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={3} placeholder={form === "resolve" ? "What was agreed, and what happens next?" : "What happened, and what was agreed?"} className={`${field} resize-y font-normal`} /></label>
          {form !== "resolve" && <label className="block text-sm font-semibold">Follow up on (optional)<input type="date" value={followUpOn} min={dayStamp(new Date())} onChange={(event) => setFollowUpOn(event.target.value)} className={`${field} font-normal`} /></label>}
          <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-[#635bdf] px-5 text-sm font-bold text-white hover:bg-[#5148cf] disabled:opacity-50">{busy ? "Saving…" : form === "resolve" ? "Resolve alert" : "Save"}</button><button type="button" onClick={() => show("")} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-[#5b6278] hover:bg-[#f7f6ff]">Cancel</button></div>
        </form>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>}
      <div className="min-w-0"><h4 className="text-sm font-extrabold">History</h4>{alert.events.length === 0 ? <p className="mt-2 text-sm text-[#5b6278]">Nothing was recorded for this alert.</p> : <ol className="mt-3">{[...alert.events].reverse().map((event, index, all) => <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">{index < all.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[9px] top-5 w-px bg-[#e4e2fb]" />}<span aria-hidden="true" className={`mt-0.5 grid h-[19px] w-[19px] shrink-0 place-items-center rounded-full text-white ${event.action === "raised" ? "bg-rose-600" : "bg-[#635bdf]"}`}>{event.action === "raised" ? <Warning size={11} weight="fill" /> : event.action === "contact" ? <Phone size={11} weight="fill" /> : <Check size={11} weight="bold" />}</span><div className="min-w-0"><p className="text-sm font-semibold">{describeEvent(event)}</p>{event.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#40435a]">{event.note}</p>}{event.follow_up_on && <p className="mt-1 text-[13px] font-semibold text-[#5148cf]">Follow up on {longDate(event.follow_up_on)}</p>}<p className="mt-0.5 text-[13px] text-[#5b6278]">{when(event.at)}{event.action === "raised" ? "" : `, ${event.mine ? "you" : event.by || "former counsellor"}`}</p></div></li>)}</ol>}</div>
    </div>}
  </article>;
}

export function CounselorAlerts({ cases, onOpenStudent }: { cases: AlertCases; onOpenStudent: (id: string) => void }) {
  const [tab, setTab] = useState<"active" | "closed">("active");
  const active = cases.alerts.filter((alert) => !isClosed(alert.status));
  const closed = cases.alerts.filter((alert) => isClosed(alert.status));
  const shown = tab === "active" ? active : closed;

  return <section aria-labelledby="safety-alerts-title" className="mb-7">
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active.length ? "bg-rose-600 text-white" : "bg-[#f0efff] text-[#5148cf]"}`}><BellRinging size={21} weight="fill" /></span>
      <div className="min-w-0 flex-1 basis-52"><h2 id="safety-alerts-title" className="text-xl font-extrabold">Safety alerts</h2><p className="text-[13px] text-[#5b6278]">Possible suicide risk in a chat. The student&apos;s words are never shown.</p></div>
      <div className="flex gap-1 rounded-xl bg-[#f0efff] p-1" role="group" aria-label="Which alerts to show">{([["active", "Needs action", active.length], ["closed", "Closed", closed.length]] as const).map(([key, label, count]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${tab === key ? "bg-white text-[#5148cf] shadow-sm" : "text-[#5b6278] hover:text-[#3c3489]"}`}>{label} ({count})</button>)}</div>
      <button type="button" onClick={() => void cases.reload()} aria-label="Refresh safety alerts" className="grid h-11 w-11 place-items-center rounded-xl text-[#5b6278] hover:bg-[#f0efff]"><ArrowClockwise size={18} /></button>
    </div>
    {cases.error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">{cases.error}</p>}
    {cases.loading ? <p role="status" className="py-4 text-sm text-[#5b6278]">Loading safety alerts…</p>
      : shown.length ? <div className="space-y-3">{shown.map((alert) => <AlertCaseCard key={alert.alert_id} alert={alert} update={cases.update} onOpenStudent={onOpenStudent} />)}</div>
      : !cases.error && <p className="rounded-2xl border border-[#e4e2fb] bg-white p-5 text-sm text-[#5b6278]">{tab === "active" ? "No alerts need action right now." : "No closed alerts yet."}</p>}
  </section>;
}
