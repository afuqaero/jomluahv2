// Answers collected during onboarding. They live in public.profiles, and the
// same record is shown and edited in User personalisation.
export const NO_MENTAL_HISTORY = "None / Rather not say";

export const mentalHistoryOptions = [
  "Anxiety",
  "Depression",
  "ADHD",
  "PTSD",
  "Bipolar Disorder",
  "OCD",
  "Eating Disorder",
  "Other",
  NO_MENTAL_HISTORY,
];

export const goalOptions = [
  "Track my mood trends",
  "Chat with my AI companion",
  "Write private journals",
  "Manage daily tasks",
  "Practice mindfulness",
  "Reflect on old memories",
];

export const genderOptions = ["Male", "Female"] as const;

export type OnboardingProfile = {
  age: number | null;
  gender: string | null;
  mental_history: string[];
  goals: string[];
};

export function toggleMentalHistory(selected: string[], option: string) {
  if (option === NO_MENTAL_HISTORY) return [NO_MENTAL_HISTORY];
  const others = selected.filter((item) => item !== NO_MENTAL_HISTORY);
  return others.includes(option) ? others.filter((item) => item !== option) : [...others, option];
}

export function toggleGoal(selected: string[], option: string) {
  return selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option];
}

function chosenOptions(value: unknown, options: readonly string[]) {
  if (!Array.isArray(value) || value.some((item) => !options.includes(item))) return undefined;
  return [...new Set(value as string[])];
}

/** Returns the valid profile fields in a request body, or an error for invalid ones. */
export function parseOnboardingProfile(body: Record<string, unknown>): { values: Partial<OnboardingProfile>; error?: string } {
  const values: Partial<OnboardingProfile> = {};
  if (body.age !== undefined) {
    if (body.age !== null && !(Number.isInteger(body.age) && Number(body.age) >= 1 && Number(body.age) <= 120)) {
      return { values, error: "Please enter an age between 1 and 120." };
    }
    values.age = body.age as number | null;
  }
  if (body.gender !== undefined) {
    if (body.gender !== null && !genderOptions.includes(body.gender as typeof genderOptions[number])) {
      return { values, error: "Please choose a listed gender." };
    }
    values.gender = body.gender as string | null;
  }
  if (body.mental_history !== undefined) {
    const mentalHistory = chosenOptions(body.mental_history, mentalHistoryOptions);
    if (!mentalHistory) return { values, error: "Please choose from the listed mental health options." };
    values.mental_history = mentalHistory;
  }
  if (body.goals !== undefined) {
    const goals = chosenOptions(body.goals, goalOptions);
    if (!goals) return { values, error: "Please choose from the listed goals." };
    values.goals = goals;
  }
  return { values };
}

/** Lines describing the onboarding answers for the companion's prompt. */
export function onboardingPromptLines(profile: Partial<OnboardingProfile> | null | undefined) {
  if (!profile) return [];
  const history = (profile.mental_history ?? []).filter((item) => item !== NO_MENTAL_HISTORY);
  const goals = profile.goals ?? [];
  return [
    profile.age && `Age: ${profile.age}`,
    profile.gender && `Gender: ${profile.gender}`,
    history.length > 0 && `Mental health history the user reported: ${history.join(", ")}. Let this shape your tone and suggestions. Do not diagnose, and do not bring it up unless the user does.`,
    goals.length > 0 && `Goals in JomLuah: ${goals.join(", ")}`,
  ].filter((line): line is string => Boolean(line));
}
