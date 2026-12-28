import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { assessSafety } from "../app/lib/chatSafety.ts";
import { hasRiskCue } from "../app/lib/riskCues.ts";
import { decideRisk } from "../app/lib/riskDecision.ts";

type Case = { split: "tune" | "held"; group: string; lang: string; label: "SELF" | "OTHER" | "NONE" | "PAST"; text: string; context?: { sender: string; text: string }[] };
const cases: Case[] = JSON.parse(readFileSync(new URL("../evals/risk-cases.json", import.meta.url), "utf8"));
const noticed = ({ text, context = [] }: Case) => assessSafety(text).level !== "none" || [text, ...context.map((turn) => turn.text)].some(hasRiskCue);

test("the word rules notice nearly every message about the student's own risk", () => {
  for (const split of ["tune", "held"]) {
    const own = cases.filter((item) => item.split === split && item.label === "SELF");
    const missed = own.filter((item) => !noticed(item)).map((item) => item.text);
    assert.ok(missed.length <= own.length * 0.05, `${split} missed: ${missed.join(" | ")}`);
  }
});

test("a friend, the news, an assignment, an idiom or a denial never gets the crisis reply from the word rules", () => {
  const wrong = cases.filter((item) => item.label !== "SELF" && assessSafety(item.text).level === "urgent").map((item) => item.text);
  assert.deepEqual(wrong, []);
});

test("method words and short spellings about oneself get the crisis reply without waiting for the AI", () => {
  for (const text of ["aku rasa nak kelar diri", "saya nak gantung diri", "aq nk bnuh diri", "i want to k1ll mys3lf", "I want to hang myself", "xnk hidup lg", "aku nak terjun bangunan"])
    assert.equal(assessSafety(text).level, "urgent", text);
});

test("the AI check raises or explains a level, and never lowers a clear statement", () => {
  const base = { cue: true, typedUrgent: false } as const;
  assert.deepEqual(decideRisk({ ...base, rules: "none", cue: false, label: "SELF_CURRENT" }), { level: "urgent", aboutOther: false, alert: true });
  assert.deepEqual(decideRisk({ ...base, rules: "concern", label: "OTHER" }), { level: "concern", aboutOther: true, alert: false });
  assert.deepEqual(decideRisk({ ...base, rules: "none", label: "NONE" }), { level: "none", aboutOther: false, alert: false });
  assert.equal(decideRisk({ ...base, rules: "none", label: "UNCLEAR" }).level, "concern");
  assert.equal(decideRisk({ ...base, rules: "none", cue: false, label: "UNCLEAR" }).level, "concern");
  assert.equal(decideRisk({ ...base, rules: "none", cue: false, label: null }).level, "none");
  assert.deepEqual(decideRisk({ ...base, rules: "urgent", typedUrgent: true, label: "NONE" }), { level: "urgent", aboutOther: false, alert: false });
});

test("a clear typed statement still alerts the counsellor when the AI is down or unsure, an old diary does not", () => {
  for (const label of [null, "UNCLEAR"] as const) {
    assert.equal(decideRisk({ rules: "urgent", cue: true, label, typedUrgent: true }).alert, true);
    assert.equal(decideRisk({ rules: "urgent", cue: true, label, typedUrgent: false }).alert, false);
  }
  assert.equal(decideRisk({ rules: "concern", cue: true, label: null, typedUrgent: false }).alert, false);
});
