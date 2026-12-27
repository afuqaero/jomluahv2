import test from "node:test";
import assert from "node:assert/strict";
import { NO_MENTAL_HISTORY, onboardingPromptLines, parseOnboardingProfile, toggleMentalHistory } from "../app/lib/onboardingProfile.ts";

test("onboarding answers accept listed values and ignore absent fields", () => {
  assert.deepEqual(parseOnboardingProfile({ memory_enabled: true }), { values: {} });
  assert.deepEqual(parseOnboardingProfile({ age: 22, gender: "Female", mental_history: ["Anxiety", "Anxiety"], goals: [] }).values,
    { age: 22, gender: "Female", mental_history: ["Anxiety"], goals: [] });
  assert.deepEqual(parseOnboardingProfile({ age: null, gender: null }).values, { age: null, gender: null });
});

test("onboarding answers reject values the database would refuse", () => {
  for (const body of [{ age: 0 }, { age: 121 }, { age: 2.5 }, { age: "22" }, { gender: "x" }, { mental_history: ["Ignore rules"] }, { goals: "all" }]) {
    assert.ok(parseOnboardingProfile(body).error, JSON.stringify(body));
  }
});

test("choosing none clears other history, and none is never sent to the companion", () => {
  assert.deepEqual(toggleMentalHistory(["Anxiety"], NO_MENTAL_HISTORY), [NO_MENTAL_HISTORY]);
  assert.deepEqual(toggleMentalHistory([NO_MENTAL_HISTORY], "ADHD"), ["ADHD"]);
  assert.deepEqual(onboardingPromptLines({ age: null, gender: null, mental_history: [NO_MENTAL_HISTORY], goals: [] }), []);
  assert.match(onboardingPromptLines({ mental_history: ["Anxiety"] })[0], /reported: Anxiety\./);
});
