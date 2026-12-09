import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const dashboardSource = readFileSync(
  new URL("../app/moodanalysis/page.tsx", import.meta.url),
  "utf8",
);

test("dashboard resolves the greeting name before waiting for encryption", () => {
  const nameResolution = dashboardSource.indexOf("setDisplayName(name);");
  const encryptionRestore = dashboardSource.indexOf("await restoreChatEncryptionKey(session.user.id)");

  assert.notEqual(nameResolution, -1);
  assert.notEqual(encryptionRestore, -1);
  assert.ok(nameResolution < encryptionRestore);
});

test("dashboard does not render the fallback name before auth resolves", () => {
  assert.match(dashboardSource, /useState<string \| null>\(null\)/);
  assert.match(dashboardSource, /\{greeting\}\{displayName \?/);
});
