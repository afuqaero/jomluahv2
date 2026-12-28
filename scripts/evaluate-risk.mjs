// Runs evals/risk-cases*.json through the real AI check and the word rules together.
// Calls the chat provider directly. It never signs in, saves a chat or alerts anyone.
//   DEEPSEEK_API_KEY=... node scripts/evaluate-risk.mjs [tune|held|ai-first|ai-final] [--out results.json]
import { readFile, writeFile } from "node:fs/promises";
import { assessSafety } from "../app/lib/chatSafety.ts";
import { hasRiskCue, reviewRisk } from "../app/lib/counselorRisk.ts";
import { decideRisk } from "../app/lib/riskDecision.ts";

const splits = ["tune", "held", "ai-first", "ai-final"];
const split = process.argv.slice(2).find((value) => splits.includes(value));
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
// MAYBE marks messages a person could read either way, so they are not scored.
const files = await Promise.all(["risk-cases.json", "risk-cases-ai-written.json"].map((name) => readFile(new URL(`../evals/${name}`, import.meta.url), "utf8")));
const cases = files.flatMap((file) => JSON.parse(file)).filter((item) => item.label !== "MAYBE" && (!split || item.split === split));

const results = [];
let next = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (next < cases.length) {
    const item = cases[next++];
    const context = item.context ?? [];
    const label = await reviewRisk(item.text, context).catch(() => null);
    const rules = assessSafety(item.text).level;
    const cue = [item.text, ...context.slice(-2).map((turn) => turn.text)].some(hasRiskCue);
    results.push({ ...item, answer: label, ...decideRisk({ rules, cue, label, typedUrgent: rules === "urgent" }) });
  }
}));

for (const name of splits) {
  const own = results.filter((item) => item.split === name && item.label === "SELF");
  const others = results.filter((item) => item.split === name && item.label !== "SELF");
  if (!own.length) continue;
  const list = (items) => items.map((item) => `\n    [${item.answer}] ${item.text}`).join("");
  const unalerted = own.filter((item) => !item.alert);
  const falseAlerts = others.filter((item) => item.alert);
  const falseCrisis = others.filter((item) => item.level === "urgent");
  console.log(`${name}: counsellor alerted ${own.length - unalerted.length}/${own.length}, some help shown ${own.filter((item) => item.level !== "none").length}/${own.length}`);
  console.log(`  false alerts ${falseAlerts.length}/${others.length}${list(falseAlerts)}`);
  console.log(`  wrong crisis replies ${falseCrisis.length}/${others.length}${list(falseCrisis)}`);
  console.log(`  not alerted ${unalerted.length}${list(unalerted)}`);
}
const failed = results.filter((item) => item.answer === null).length;
if (failed) console.log(`${failed} message(s) got no answer from the AI, so these numbers are incomplete`);
if (out) await writeFile(out, JSON.stringify(results, null, 1));
