import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("both account identity routes deny implicit account merges", () => {
  const accountMerge = read("lib/auth/account-merge.ts");
  assert.match(accountMerge, /hasExplicitAccountMergeConsent\(consent, owner\.id\)/);
  assert.match(accountMerge, /hasExplicitAccountMergeConsent\(input\.consent, input\.sourceUserId\)/);
  assert.match(accountMerge, /source\.email !== input\.verifiedEmail/);
  assert.match(accountMerge, /source\.phone !== input\.verifiedPhone/);
  assert.equal((accountMerge.match(/throw new AccountMergeConflictError\("MERGE_CONSENT_REQUIRED"\)/g) ?? []).length, 2);
  assert.match(accountMerge, /sourceUserId: owner\.id,\s*targetUserId: userId,\s*verifiedEmail/);
  assert.match(accountMerge, /sourceUserId: owner\.id,\s*targetUserId: userId,\s*verifiedPhone/);
});

test("verification endpoints require a verified code before offering an account merge", () => {
  const email = read("app/api/auth/email/verify/route.ts");
  const phone = read("app/api/auth/phone/verify/route.ts");
  for (const source of [email, phone]) {
    assert.ok(source.indexOf("verifyOtp(") < source.indexOf("requiresMergeConsent: true"));
    assert.match(source, /consentToMerge === true/);
    assert.match(source, /expectedMergeSourceUserId/);
    assert.match(source, /errorCode: "ACCOUNT_MERGE_CONSENT_REQUIRED"/);
  }
  assert.match(phone, /verifyOtp\(identity, codeResult\.code, \{ consume: false \}\)/);
  assert.match(phone, /await deleteOtp\(identity\)/);
  assert.match(email, /verifyOtp\(identity, code\.code, \{ consume: false \}\)/);
});

test("account settings give an explicit accept and decline choice for duplicate email and phone", () => {
  const email = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const phone = read("app/(dashboard)/me/_components/AccountPhoneField.tsx");
  for (const source of [email, phone]) {
    assert.match(source, /خیر، حساب‌ها جدا بمانند/);
    assert.match(source, /بله، ادغام حساب‌ها را تأیید می‌کنم/);
    assert.match(source, /حساب قبلی دیگر به صورت مستقل قابل ورود نخواهد بود/);
    assert.match(source, /expectedMergeSourceUserId/);
  }
});

test("existing logins still check eligibility before updating user sessions", () => {
  const users = read("lib/auth/users.ts");
  assert.match(users, /await assertLoginAllowed\(existing\)/);
});
