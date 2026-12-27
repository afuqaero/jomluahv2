import assert from "node:assert/strict";
import test from "node:test";
import { backupFact, cleanFact, factSlot, factTopic } from "../app/lib/funFact.ts";

test("the fun fact changes at midnight and noon in Malaysia", () => {
  const at = (time: string) => factSlot(Date.parse(`2026-12-27T${time}+08:00`));
  assert.equal(at("00:00:00"), at("11:59:59"));
  assert.equal(at("12:00:00"), at("11:59:59") + 1);
});

test("only short, gentle facts are shown, and every backup passes", () => {
  assert.equal(cleanFact('"Did you know? music can help you settle after a long day."'), "Music can help you settle after a long day.");
  for (const bad of ["", "Too short.", "Studies show 80 percent of students feel better after a nap.", "A walk can cure depression if you do it every single day."]) assert.equal(cleanFact(bad), "", bad);
  for (let slot = 0; slot < 14; slot += 1) {
    assert.equal(cleanFact(backupFact(slot)), backupFact(slot));
    assert.ok(factTopic(slot));
  }
});
