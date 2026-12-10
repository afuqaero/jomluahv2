import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const loginPageSource = readFileSync(
  new URL("../app/login/page.tsx", import.meta.url),
  "utf8",
);

test("login performs a full navigation after authentication", () => {
  assert.match(loginPageSource, /window\.location\.replace\(destination\)/);
  assert.doesNotMatch(loginPageSource, /setTimeout\(\(\) => router\.push\(destination\)/);
});

test("private-chat key bootstrap cannot block an authenticated redirect", () => {
  const submitStart = loginPageSource.indexOf("const handleLoginSubmit");
  const redirect = loginPageSource.indexOf("redirectAfterAuthentication(destination)", submitStart);

  assert.match(loginPageSource, /catch \(encryptionError\)/);
  assert.match(loginPageSource, /Private chat key bootstrap skipped after successful sign-in/);
  assert.ok(submitStart < redirect);
});
