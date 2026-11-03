import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (file) => readFileSync(resolve(process.cwd(), file), "utf8");

test("duplicate identity check occurs after rate limits and before OTP delivery", () => {
  for (const [path, channel] of [
    ["app/api/auth/email/request/route.ts", "email"],
    ["app/api/auth/phone/request/route.ts", "phone"],
  ]) {
    const file = source(path);
    const check = `isAccountContactUsedByAnotherUser("${channel}"`;
    assert.ok(file.indexOf("consumeRateLimit(") < file.indexOf(check), path);
    assert.ok(file.indexOf(check) < file.indexOf("issueOtpChallenge("), path);
    assert.match(file, /accountContactConflictPayload/);
    assert.match(file, /status: 409/);
  }
});

test("linkVerifiedEmail and linkVerifiedPhone never merge accounts", () => {
  const code = source("lib/auth/account-merge.ts");
  const ordinaryAccountLinkFunctions = code.slice(code.indexOf("export async function linkVerifiedEmail"), code.indexOf("export async function createMergeSupportTicket"));
  assert.match(ordinaryAccountLinkFunctions, /throw new AccountMergeConflictError\(ACCOUNT_CONTACT_IN_USE\)/);
  assert.equal((ordinaryAccountLinkFunctions.match(/throw new AccountMergeConflictError\(ACCOUNT_CONTACT_IN_USE\)/g) || []).length, 2);
  assert.doesNotMatch(ordinaryAccountLinkFunctions, /mergeUserAccounts\(/);
  assert.match(code, /ACCOUNT_MERGE_REQUIRES_ADMIN_REVIEW/);
  assert.match(code, /email: \{ equals: normalizedEmail, mode: "insensitive" \}/);
});

test("duplicate conflicts never leak owner details and require an alternate identity", () => {
  const helper = source("lib/auth/account-contact-conflict.ts");
  assert.match(helper, /ACCOUNT_CONTACT_IN_USE/);
  assert.match(helper, /متعلق به حساب دیگری است/);
  assert.doesNotMatch(helper, /owner\?\.id|owner\.email|owner\.phone/);
  assert.match(helper, /mode: "insensitive"/);
});

test("verification handles unique collisions without changing user account state", () => {
  const email = source("app/api/auth/email/verify/route.ts");
  const phone = source("app/api/auth/phone/verify/route.ts");
  assert.match(email, /if \(code === "P2002"\)/);
  assert.match(email, /accountContactConflictPayload\("email"\)/);
  assert.match(phone, /isAccountContactUniqueError\(error\)/);
  assert.match(phone, /accountContactConflictPayload\("phone"\)/);
  assert.match(email, /verifyOtp\(identity, code\.code, \{ consume: false \}\)/);
  assert.match(phone, /verifyOtp\(/);
});

test("both account interfaces display the conflict instead of prompting account merge", () => {
  const email = source("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const phone = source("app/(dashboard)/me/_components/AccountPhoneField.tsx");
  assert.match(email, /emailFeedbackFromPayload/);
  assert.match(phone, /setError\(\(data\.message/);
  assert.match(phone, /role="alert"/);
});
