// A short mental health fact for the Mood analysis page. It changes at midnight and noon, Malaysia time.
export const factSlot = (now = Date.now()) => Math.floor((now + 8 * 3_600_000) / (12 * 3_600_000));

const TOPICS = ["sleep", "moving your body", "gratitude", "friendship", "slow breathing", "music", "time in nature", "writing things down", "study breaks", "kindness", "asking for help", "laughter", "daily routines", "naming feelings"];

// Shown when the AI cannot answer or writes something that does not pass the checks.
const BACKUPS = [
  "Putting a feeling into words can make it easier to handle.",
  "A short walk can lift your mood, even on a busy study day.",
  "Sleep helps your brain sort through the feelings of the day.",
  "Talking to someone you trust can make a worry feel lighter.",
  "Slow breathing, with a longer breath out, can help your body settle.",
  "Time around trees or plants can help many people feel calmer.",
  "Small breaks while studying can help your mind stay fresh.",
  "Doing something kind for someone can brighten your own day too.",
];

export const factTopic = (slot: number) => TOPICS[slot % TOPICS.length];
export const backupFact = (slot: number) => BACKUPS[slot % BACKUPS.length];

/** Returns the fact if it is short, gentle and safe to show, otherwise nothing. */
export function cleanFact(raw: string | null | undefined) {
  const text = (raw ?? "").trim().replace(/^["'“]+|["'”]+$/g, "").replace(/^(fun fact|did you know)[?:,!]?\s*/i, "");
  if (text.length < 30 || text.length > 130 || /[\n*#]/.test(text)) return "";
  // Numbers invite made-up statistics, and the card must never sound like medical advice.
  if (/\d|percent|\bcures?\b|diagnos|medication|medicine|suicid|self.?harm|disorder|therapy replace/i.test(text)) return "";
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
