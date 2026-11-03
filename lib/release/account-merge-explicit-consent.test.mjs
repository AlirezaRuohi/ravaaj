import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("duplicate account identity never merges through normal email or phone linking", () => {
  const code = read("lib/auth/account-merge.ts");
  assert.match(code, /hasExplicitAccountMergeConsent\(input\.consent, input\.sourceUserId\)/);
  assert.match(code, /assertAuthorizedMergeIntent\(/);
  assert.match(code, /source\.email !== input\.verifiedEmail/);
  assert.match(code, /source\.phone !== input\.verifiedPhone/);
  assert.match(code, /MERGE_TARGET_VERIFICATION_REQUIRED/);
  const links = code.slice(code.indexOf("export async function linkVerifiedEmail"));
  assert.equal((links.match(/throw new AccountMergeConflictError\("MERGE_CONSENT_REQUIRED"\)/g) || []).length, 2);
  assert.doesNotMatch(links, /return mergeUserAccounts\(/);
});

test("verified source OTP creates an opaque short-lived server-side merge intent", () => {
  const email = read("app/api/auth/email/verify/route.ts");
  const phone = read("app/api/auth/phone/verify/route.ts");
  const service = read("lib/auth/account-merge-intent.ts");
  for (const source of [email, phone]) {
    assert.ok(source.indexOf("verifyOtp(") < source.indexOf("createAccountMergeIntent({"));
    assert.match(source, /mergeIntentToken/);
    assert.match(source, /await deleteOtp\(identity\)/);
    assert.doesNotMatch(source, /mergeSourceUserId: owner\.id/);
  }
  assert.match(service, /crypto\.randomBytes\(32\)/);
  assert.match(service, /const TTL_SECONDS = 10 \* 60/);
  assert.match(service, /"EX", TTL_SECONDS, "NX"/);
});

test("current account independently verifies existing confirmed contact through OTP", () => {
  const request = read("app/api/auth/account-merge/request/route.ts");
  const confirm = read("app/api/auth/account-merge/confirm/route.ts");
  const service = read("lib/auth/account-merge-intent.ts");
  assert.match(request, /targetMergeContact\(currentUserId\)/);
  assert.match(request, /issueOtpChallenge\(/);
  assert.match(request, /maskMergeContact\(/);
  assert.match(confirm, /verifyOtp\(otpIdentity, code\.code, \{ consume: false \}\)/);
  assert.match(confirm, /authorizeAccountMergeIntent\(/);
  assert.match(confirm, /mergeUserAccounts\(/);
  assert.match(confirm, /mergeIntentToken: token/);
  assert.match(service, /user\.phone && user\.phoneVerifiedAt/);
  assert.match(service, /user\.email && user\.emailVerifiedAt/);
  assert.match(service, /current\.channel === intent\.targetVerifiedChannel/);
  assert.match(service, /current\.identifier === intent\.targetVerifiedIdentifier/);
});

test("account settings let the user decline or complete two identity verifications", () => {
  const email = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const phone = read("app/(dashboard)/me/_components/AccountPhoneField.tsx");
  const shared = read("components/auth/AccountMergeConfirmation.tsx");
  for (const source of [email, phone]) {
    assert.match(source, /AccountMergeConfirmation/);
    assert.match(source, /mergeIntentToken/);
  }
  assert.match(shared, /خیر، حساب‌ها جدا بمانند/);
  assert.match(shared, /بله، ادغام حساب‌ها را تأیید می‌کنم/);
  assert.match(shared, /حساب قبلی دیگر به صورت مستقل قابل ورود نخواهد بود/);
  assert.match(shared, /کد پنج رقمی حساب فعلی/);
  assert.match(shared, /تأیید نهایی ادغام/);
});

test("login eligibility is awaited before mutating an existing account", () => {
  const users = read("lib/auth/users.ts");
  assert.match(users, /await assertLoginAllowed\(existing\)/);
});
