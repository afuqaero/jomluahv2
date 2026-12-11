import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const neonClientSource = readFileSync("app/lib/neonClient.ts", "utf8");

test("browser data requests do not use Neon's opaque session token as a JWT", () => {
  assert.match(neonClientSource, /const segments = token\?\.split\("\."\)/);
  assert.match(neonClientSource, /segments\.length === 3/);
  assert.match(neonClientSource, /disableCookieCache=true/);
  assert.match(neonClientSource, /set-auth-jwt/);
});
