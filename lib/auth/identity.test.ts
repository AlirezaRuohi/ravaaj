import assert from "node:assert/strict";
import test from "node:test";
import { validateAuthIdentity, validateEmail } from "./identity";

test("normalizes and accepts an Iranian mobile number", () => {
  const result = validateAuthIdentity("+98 912 345 6789", "sms");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.identifier, "09123456789");
    assert.equal(result.channel, "sms");
  }
});

test("normalizes email addresses", () => {
  const result = validateEmail("  User@Example.COM ");
  assert.deepEqual(result, { ok: true, email: "user@example.com" });
});

test("rejects invalid identity values", () => {
  assert.equal(validateAuthIdentity("09123", "sms").ok, false);
  assert.equal(validateAuthIdentity("not-an-email", "email").ok, false);
});
