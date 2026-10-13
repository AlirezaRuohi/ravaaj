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

test("accepts gmail.com and gamil.com addresses without bypassing email verification", () => {
  const gmail = validateAuthIdentity("  Person@GMAIL.COM ", "email");
  const gamil = validateAuthIdentity("  Person@GAMIL.COM ", "email");

  assert.deepEqual(gmail, {
    ok: true,
    channel: "email",
    identifier: "person@gmail.com",
    phone: null,
    email: "person@gmail.com",
  });
  assert.deepEqual(gamil, {
    ok: true,
    channel: "email",
    identifier: "person@gamil.com",
    phone: null,
    email: "person@gamil.com",
  });
  assert.equal(validateAuthIdentity("person@gamil", "email").ok, false);
  assert.equal(validateAuthIdentity("person@@gamil.com", "email").ok, false);
});
