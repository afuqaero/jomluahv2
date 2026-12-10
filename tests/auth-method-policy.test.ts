import assert from "node:assert/strict";
import test from "node:test";
import {
  googleAccountConflictMessage,
  isExistingAccountError,
  isGoogleAccountConflict,
} from "../app/lib/authMethodPolicy.ts";

test("Google account conflicts stay an explicit method error", () => {
  assert.equal(isGoogleAccountConflict({ code: "account_not_linked" }), true);
  assert.match(googleAccountConflictMessage, /email and password/);
});

test("normal registration recognizes managed-auth duplicate errors", () => {
  assert.equal(isExistingAccountError({ code: "USER_ALREADY_EXISTS" }), true);
  assert.equal(isExistingAccountError({ message: "User already exists. Use another email." }), true);
  assert.equal(isExistingAccountError({ message: "invalid email or password" }), false);
});
