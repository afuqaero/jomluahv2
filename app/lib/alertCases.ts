export type AlertStatus = "open" | "seen" | "contacted" | "resolved" | "acknowledged";

export type AlertEvent = {
  id: number;
  action: "raised" | "seen" | "contact" | "note" | "resolved";
  contact_with: ContactWith | null;
  outcome: ContactOutcome | null;
  note: string | null;
  follow_up_on: string | null;
  at: string;
  by: string | null;
  mine: boolean | null;
};

export type AlertCase = {
  alert_id: string;
  student_id: string;
  student_name: string | null;
  student_phone: string | null;
  guardian_name: string | null;
  guardian_relationship: string | null;
  guardian_phone: string | null;
  status: AlertStatus;
  resolution: Resolution | null;
  occurrence_count: number;
  first_occurred_at: string;
  last_occurred_at: string;
  closed_at: string | null;
  follow_up_on: string | null;
  events: AlertEvent[];
};

export const contactLabels = { student: "Student", guardian: "Guardian", other: "Someone else" } as const;
export const outcomeLabels = { reached: "Spoke to them", no_answer: "No answer", message_sent: "Left a message" } as const;
export const resolutionLabels = { safe: "Student is safe", referred: "Referred for more help", false_alarm: "Not a real risk" } as const;
export type ContactWith = keyof typeof contactLabels;
export type ContactOutcome = keyof typeof outcomeLabels;
export type Resolution = keyof typeof resolutionLabels;

export const alertSteps = [["open", "New"], ["seen", "Seen"], ["contacted", "Contacted"], ["resolved", "Resolved"]] as const;
export const isClosed = (status: AlertStatus) => status === "resolved" || status === "acknowledged";

export type AlertUpdate =
  | { action: "seen" }
  | { action: "note"; note: string; followUpOn: string | null }
  | { action: "contact"; contactWith: ContactWith; outcome: ContactOutcome; note: string; followUpOn: string | null }
  | { action: "resolve"; resolution: Resolution; note: string };

/** Checks an update from the browser. The database applies the same rules again. */
export function parseAlertUpdate(body: Record<string, unknown>): { update: AlertUpdate } | { error: string } {
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > 1000) return { error: "Keep the note under 1,000 characters." };
  const followUpOn = body.followUpOn ? String(body.followUpOn) : null;
  if (followUpOn && (!/^\d{4}-\d{2}-\d{2}$/.test(followUpOn) || Number.isNaN(Date.parse(followUpOn)))) return { error: "Choose a valid follow-up date." };
  const listed = (value: unknown, options: object) => typeof value === "string" && Object.hasOwn(options, value);
  switch (body.action) {
    case "seen": return { update: { action: "seen" } };
    case "note": return note ? { update: { action: "note", note, followUpOn } } : { error: "Write a note first." };
    case "contact":
      if (!listed(body.contactWith, contactLabels) || !listed(body.outcome, outcomeLabels)) return { error: "Choose who you contacted and what happened." };
      return { update: { action: "contact", contactWith: body.contactWith as ContactWith, outcome: body.outcome as ContactOutcome, note, followUpOn } };
    case "resolve":
      if (!listed(body.resolution, resolutionLabels)) return { error: "Choose how it ended." };
      return note ? { update: { action: "resolve", resolution: body.resolution as Resolution, note } } : { error: "Write a short note about how it ended." };
    default: return { error: "Choose what to do with this alert." };
  }
}

export function describeEvent(event: AlertEvent) {
  if (event.action === "raised") return "JomLuah found possible signs of suicide risk";
  if (event.action === "seen") return "Opened the alert";
  if (event.action === "note") return "Added a note";
  if (event.action === "resolved") return "Resolved the alert";
  const who = event.contact_with === "student" ? "the student" : event.contact_with === "guardian" ? "the guardian" : "someone else";
  return event.outcome === "reached" ? `Spoke to ${who}` : event.outcome === "message_sent" ? `Left a message for ${who}` : `Tried ${who}, no answer`;
}
