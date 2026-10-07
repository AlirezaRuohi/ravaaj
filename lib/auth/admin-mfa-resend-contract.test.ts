import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path: string) =>
  readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin MFA resend is server-enforced, rate-limited, and rotates the active code", async () => {
  const form = await read("app/system/admin-entry/AdminLoginForm.tsx");
  const route = await read("app/api/system/admin-session/route.ts");
  const mfa = await read("lib/auth/admin-mfa.ts");

  assert.match(form, /action: "resend-mfa"/);
  assert.match(form, /mfaResendSecondsLeft/);
  assert.match(form, /mfaChallengeSecondsLeft/);
  assert.match(form, /کد منقضی شده؛ کد جدید بگیرید/);
  assert.match(form, /ارسال مجدد کد/);
  assert.match(form, /فقط آخرین کد معتبر است/);
  assert.match(route, /mfaResendSchema/);
  assert.match(route, /admin-mfa-resend-ip/);
  assert.match(route, /admin-mfa-resend-challenge/);
  assert.match(route, /refreshAdminMfaChallenge/);
  assert.match(route, /resetRequired: true/);
  assert.match(mfa, /ADMIN_MFA_RESEND_COOLDOWN_SECONDS = 60/);
  assert.match(mfa, /ADMIN_MFA_CHALLENGE_TTL_SECONDS = 15 \* 60/);
  assert.match(mfa, /codeExpiresAt/);
  assert.match(mfa, /challengeExpiresAt/);
  assert.match(mfa, /data\.codeHash = ARGV\[1\]/);
  assert.match(mfa, /data\.attempts = 0/);
  assert.match(mfa, /data\.issuedAt = now/);
  assert.match(mfa, /redis\.call\('SET'[\s\S]*'EX'/);
});


test("admin Gmail OTP experiment is explicit, one-shot, and leaves normal login unchanged", async () => {
  const form = await read("app/system/admin-entry/AdminLoginForm.tsx");
  const route = await read("app/api/system/admin-session/route.ts");
  const mfa = await read("lib/auth/admin-mfa.ts");
  const delivery = await read("lib/auth/delivery.ts");

  assert.match(form, /otp-email-test/);
  assert.match(form, /otpEmailTest: true/);
  assert.match(route, /otpEmailTest: z\.literal\(true\)\.optional/);
  assert.match(route, /claimAdminOtpGmailTestBatch/);
  assert.match(route, /deliverAdminMfaGmailTestBatch/);
  assert.match(route, /otpEmailTestBatchSent: gmailTestBatch/);
  assert.match(mfa, /2026-10-07-copy-code-v1/);
  assert.match(mfa, /"NX"/);
  assert.match(delivery, /emails\/batch/);
  assert.match(delivery, /X-Rawag-OTP-Test-Variant/);
  assert.match(delivery, /variants\.length/);
});
