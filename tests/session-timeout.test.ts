import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IDLE_TIMEOUT_MINUTES, IDLE_TIMEOUT_MS } from "../app/lib/sessionTimeout.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every role uses the same 5-minute idle limit", () => {
  assert.equal(IDLE_TIMEOUT_MINUTES, 5);
  assert.equal(IDLE_TIMEOUT_MS, 300_000);
  for (const path of ["app/lib/staffSession.ts", "app/lib/useStaffSession.ts", "app/lib/useInactivityLogout.ts"]) {
    const source = read(path);
    assert.match(source, /IDLE_TIMEOUT_MS/, path);
    assert.doesNotMatch(source, /\b60000\b|30 \* 60 \* 1000/, path);
  }
});
