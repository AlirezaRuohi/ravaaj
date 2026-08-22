import assert from "node:assert/strict";
import test from "node:test";
import { changedSensitiveFields, changedUserSensitiveFields, comparableUserUpdateField } from "./sensitive-update.mjs";

const USER_FIELDS = new Set([
  "phone", "email", "status", "riskLevel", "verified", "profileCompleted",
  "phoneVerified", "emailVerified", "restrictions", "loginBlockedUntil", "referralCode",
]);

test("removed email-only users do not produce false sensitive changes", () => {
  const current = {
    phone: null,
    email: "user@example.com",
    status: "removed",
    riskLevel: "low",
    profileCompleted: false,
    phoneVerifiedAt: null,
    emailVerifiedAt: null,
    restrictions: undefined,
    loginBlockedUntil: null,
    referralCode: null,
  };
  const submitted = {
    phone: "",
    email: " USER@EXAMPLE.COM ",
    status: "removed",
    riskLevel: "low",
    verified: false,
    phoneVerified: false,
    emailVerified: false,
    restrictions: [],
    loginBlockedUntil: "",
    referralCode: "",
  };

  assert.deepEqual(changedUserSensitiveFields(submitted, current, USER_FIELDS), []);
});

test("removed phone-only users do not produce false sensitive changes", () => {
  const current = {
    phone: "09123456789",
    email: null,
    status: "removed",
    profileCompleted: true,
    phoneVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
    emailVerifiedAt: null,
    restrictions: ["messaging", "commenting"],
  };
  const submitted = {
    phone: "+98 912-345-6789",
    email: "",
    status: "removed",
    verified: true,
    phoneVerified: true,
    emailVerified: false,
    restrictions: ["commenting", "messaging"],
  };

  assert.deepEqual(changedUserSensitiveFields(submitted, current, USER_FIELDS), []);
});

test("Persian phone digits are equivalent to the stored normalized identity", () => {
  assert.equal(comparableUserUpdateField("phone", "۰۹۱۲ ۳۴۵ ۶۷۸۹"), "09123456789");
});

test("real identity, status and restriction changes remain sensitive", () => {
  const current = {
    phone: "09123456789",
    email: null,
    status: "removed",
    profileCompleted: false,
    restrictions: [],
  };
  const submitted = {
    phone: "09120000000",
    email: "new@example.com",
    status: "active",
    verified: true,
    restrictions: ["messaging"],
  };

  assert.deepEqual(
    changedUserSensitiveFields(submitted, current, USER_FIELDS),
    ["phone", "email", "status", "verified", "restrictions"],
  );
});

test("boolean strings and empty values compare by meaning", () => {
  assert.equal(comparableUserUpdateField("verified", "false"), false);
  assert.equal(comparableUserUpdateField("verified", "true"), true);
  assert.equal(comparableUserUpdateField("phone", null), "");
  assert.equal(comparableUserUpdateField("email", undefined), "");
});

test("generic sensitive comparison keeps exact non-user semantics", () => {
  assert.deepEqual(
    changedSensitiveFields({ status: "published", paymentEnabled: true }, { status: "draft", paymentEnabled: true }, new Set(["status", "paymentEnabled"])),
    ["status"],
  );
});
