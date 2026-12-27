// How long after signing in the companion still counts as "just logged in".
export const FRESH_LOGIN_MS = 3 * 60 * 1000;

const toTime = (value: string | number | Date | null | undefined) => {
  const time = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(time) ? null : time;
};

/**
 * Decides what the companion opens with. Right after signing in the student
 * gets a new chat. Once they have been in the app for a few minutes, or have
 * already chatted since signing in, the latest conversation opens instead.
 */
export function shouldStartNewChat({ signedInAt, lastMessageAt, now }: {
  signedInAt: string | number | Date | null | undefined;
  lastMessageAt: string | number | Date | null | undefined;
  now: number;
}): boolean {
  const signedIn = toTime(signedInAt);
  if (signedIn === null || now - signedIn >= FRESH_LOGIN_MS) return false;
  const lastMessage = toTime(lastMessageAt);
  return lastMessage === null || lastMessage <= signedIn;
}
