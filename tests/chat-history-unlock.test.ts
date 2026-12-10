import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const encryptionSource = readFileSync("app/lib/chatEncryption.ts", "utf8");
const ensureStart = encryptionSource.indexOf("export async function ensureDeviceChatEncryptionKey");
const ensureSource = encryptionSource.slice(ensureStart, encryptionSource.indexOf("export function clearChatEncryptionKey", ensureStart));

test("does not create a replacement device key while protected history may already exist", () => {
  assert.notEqual(ensureStart, -1, "chat key bootstrap function should exist");
  assert.match(encryptionSource, /async function hasProtectedUserData\(userId: string\)/, "bootstrap must have a protected-data guard");
  assert.match(ensureSource, /await hasProtectedUserData\(userId\)/, "bootstrap must detect existing protected data before creating anything");
  assert.match(ensureSource, /Existing protected chat history needs to be unlocked/, "bootstrap must expose an unlock-required state");
});
