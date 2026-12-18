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

test("accepts company mailboxes as well as gmail, and says invalid emails are invalid", () => {
  const company = validateAuthIdentity("  Engineer@Acme.CO.IR ", "email");
  const gmail = validateAuthIdentity("  Person@GMAIL.COM ", "email");
  const outlook = validateAuthIdentity("person@outlook.com", "email");

  assert.deepEqual(company, {
    ok: true,
    channel: "email",
    identifier: "engineer@acme.co.ir",
    phone: null,
    email: "engineer@acme.co.ir",
  });
  assert.deepEqual(gmail, {
    ok: true,
    channel: "email",
    identifier: "person@gmail.com",
    phone: null,
    email: "person@gmail.com",
  });
  assert.equal(outlook.ok, true);
  const missingDomain = validateAuthIdentity("person@gamil", "email");
  const doubleAt = validateAuthIdentity("person@@company.com", "email");
  const doubleDot = validateAuthIdentity("person@company..com", "email");
  assert.equal(missingDomain.ok, false);
  assert.equal(doubleAt.ok, false);
  assert.equal(doubleDot.ok, false);
  if (!missingDomain.ok) assert.equal(missingDomain.message, "این ایمیل نامعتبر است.");
  if (!doubleAt.ok) assert.equal(doubleAt.message, "این ایمیل نامعتبر است.");
  if (!doubleDot.ok) assert.equal(doubleDot.message, "این ایمیل نامعتبر است.");
});
