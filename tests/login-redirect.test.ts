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
