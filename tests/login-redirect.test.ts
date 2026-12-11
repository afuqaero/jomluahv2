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

test("private-chat key bootstrap completes before an authenticated redirect", () => {
  const submitStart = loginPageSource.indexOf("const handleLoginSubmit");
  const redirect = loginPageSource.indexOf("redirectAfterAuthentication(destination)", submitStart);

  assert.match(loginPageSource, /await unlockChatForLogin\(userId, password, rememberChatOnDevice\)/);
  assert.doesNotMatch(loginPageSource, /Private chat key bootstrap skipped after successful sign-in/);
  assert.ok(submitStart < redirect);
});

test("login fields allow the browser to autofill real credentials", () => {
  assert.match(loginPageSource, /<form onSubmit=\{handleLoginSubmit\} className="w-full" autoComplete="on">/);
  assert.match(loginPageSource, /autoComplete="username"/);
  assert.match(loginPageSource, /autoComplete="current-password"/);
  assert.doesNotMatch(loginPageSource, /autoComplete="new-password"/);
});
