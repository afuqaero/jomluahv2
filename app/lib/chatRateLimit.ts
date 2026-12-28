const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const buckets = new Map<string, { count: number; resetAt: number }>();

/** `key` is the account, with a prefix for anything counted separately from chat. */
export function enforceChatRateLimit(key: string, now = Date.now()) {
  if (buckets.size > 10_000) {
    for (const [old, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(old);
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= MAX_REQUESTS) return { allowed: false, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
  current.count++;
  return { allowed: true, retryAfterSeconds: 0 };
}
