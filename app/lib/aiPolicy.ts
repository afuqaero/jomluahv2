export const MEMORY_CATEGORIES = [
  "general",
  "preference",
  "personal",
  "goal",
  "support",
  "schedule",
] as const;

export type MemoryCategory = typeof MEMORY_CATEGORIES[number];

const categorySet = new Set<string>(MEMORY_CATEGORIES);

export function hasToolIntent(text: string) {
  return /\b(?:remember\s+(?:this|that|these|those|my)|save\s+(?:(?:this|that|these|those)\s+)?(?:to|in|into)\s+(?:my\s+)?memory|save\s+(?:this|that|these|those)|store\s+(?:(?:this|that|these|those|memory)\s+)?(?:to|in|into)\s+(?:my\s+)?memory|store\s+(?:this|that|these|those|memory)|keep\s+(?:this|that|these|those)\s+(?:(?:in|to)\s+)?memory|forget|delete\s+(?:that|my\s+)?memory|what do you remember|journal|diary|mood history|mood trend)\b|\b(?:ingat\s+(?:ini|itu|ni|tu|benda ni|hal ni)|simpan(?:\s+(?:ini|itu|ni|tu|benda ni|hal ni))?(?:\s+dalam\s+(?:memori|ingatan))?|lupa|padam memori|jurnal|diari|sejarah mood|trend mood)\b/i.test(text);
}

export function allowsMemorySave(text: string) {
  if (/\b(?:do|did|can|could|would)\s+you\s+remember\b|\bremember\s+(?:what|when|how|whether|if)\b|\bingat\s+tak\b/i.test(text)) return false;
  const command = /\b(?:remember\s+(?:this|that|these|those|my)|save\s+(?:(?:this|that|these|those)\s+)?(?:to|in|into)\s+(?:my\s+)?memory|save\s+(?:this|that|these|those)|store\s+(?:(?:this|that|these|those|memory)\s+)?(?:to|in|into)\s+(?:my\s+)?memory|store\s+(?:this|that|these|those|memory)|keep\s+(?:this|that|these|those)\s+(?:(?:in|to)\s+)?memory)\b/i;
  const malayCommand = /\b(?:ingat\s+(?:ini|itu|ni|tu|benda ni|hal ni)|simpan(?:\s+(?:ini|itu|ni|tu|benda ni|hal ni))?(?:\s+dalam\s+(?:memori|ingatan))?)\b/i;
  return command.test(text) || malayCommand.test(text);
}

export function hasTeachingIntent(text: string) {
  return /\b(?:actually|correction|to clarify|for your information|let me teach you|you got that wrong|that's not correct|that is not correct|you are wrong|i meant)\b|\b(?:sebenarnya|pembetulan|nak betulkan|aku nak ajar|untuk pengetahuan|yang betul ialah|salah tu|bukan macam tu|kau silap)\b/i.test(text);
}

export function allowsMemoryForget(text: string) {
  return /^(?:(?:please|tolong)\s+|(?:can|could|would)\s+you\s+|i\s+(?:want|need)\s+you\s+to\s+)?(?:forget|delete|lupa|padam)\b/i.test(text.trim());
}

export function containsSecretData(content: string) {
  return /\b(?:password|passcode|pin|credit card|bank account|api key|secret key)\b/i.test(content);
}

export function normaliseMemoryCategory(value: unknown): MemoryCategory {
  return typeof value === "string" && categorySet.has(value)
    ? value as MemoryCategory
    : "general";
}

export function normaliseImportance(value: unknown) {
  return Math.round(Math.max(1, Math.min(5, Number(value) || 3)));
}

export function normaliseMemoryContent(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 1000) : "";
}
