import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");

test("successful referral rewards are 5000 tomans for new invites", () => {
  const referrals = read("lib/auth/referrals.ts");
  assert.match(referrals, /export const REFERRAL_REWARD = 5000;/);
  assert.match(referrals, /amount: REFERRAL_REWARD/);
  assert.match(referrals, /idempotencyKey: `referral-reward:/);
  assert.match(referrals, /creditEarned: successful \* REFERRAL_REWARD/);
});

test("dashboard uses the same reward rate and explains that a completed profile is required", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.match(dashboard, /data\?\.rewardPerInvite \?\? 5000/);
  assert.match(dashboard, /پروفایلش را کامل کند، \{rewardFa\} تومان/);
  assert.match(dashboard, /پاداش دعوت‌های موفق قبلی هم با همین مبلغ محاسبه می‌شود/);
  assert.doesNotMatch(dashboard, /data\?\.rewardPerInvite \?\? 20000/);
});

test("email signup supports the exact entered address with OTP confirmation", () => {
  const validator = read("lib/auth/identity.ts");
  const request = read("app/api/auth/request-otp/route.ts");
  const verify = read("app/api/auth/verify-otp/route.ts");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const modal = read("components/auth/AuthModal.tsx");

  assert.match(validator, /const email = normalizeEmail\(value\)/);
  assert.match(validator, /return \{ ok: true as const, email \}/);
  assert.match(request, /validateAuthIdentity\(rawIdentifier, body.channel\)/);
  assert.match(request, /deliverOtp\(result.channel, result.identifier, code, expiresIn\)/);
  assert.match(verify, /verifyOtp\(identityResult.identifier, codeResult.code\)/);
  assert.doesNotMatch(auth2, /کد تأیید فقط به همین نشانی ارسال می‌شود/);
  assert.doesNotMatch(modal, /کد تأیید فقط به همین نشانی ارسال می‌شود/);
});
