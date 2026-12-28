import type { SafetyLevel } from "./chatSafety";

export type RiskLabel = "SELF_CURRENT" | "OTHER" | "NONE" | "UNCLEAR";

/**
 * Puts the word rules and the AI check together. `label` is null when the AI
 * could not answer. The rules can only be raised here, never lowered: telling a
 * safe student the helplines costs little, missing one at risk does not.
 */
export function decideRisk({ rules, cue, label, typedUrgent }: {
  rules: SafetyLevel;
  /** A risk word in this message or just before it, so an unsure answer still matters. */
  cue: boolean;
  label: RiskLabel | null;
  /** The student typed it now, rather than attaching an older diary. */
  typedUrgent: boolean;
}): { level: SafetyLevel; aboutOther: boolean; alert: boolean } {
  if (label === "SELF_CURRENT") return { level: "urgent", aboutOther: false, alert: true };
  const unsure = label === null || label === "UNCLEAR";
  if (rules === "urgent") return { level: "urgent", aboutOther: false, alert: unsure && typedUrgent };
  if (label === "OTHER") return { level: "concern", aboutOther: true, alert: false };
  return { level: unsure && cue ? "concern" : rules, aboutOther: false, alert: false };
}
