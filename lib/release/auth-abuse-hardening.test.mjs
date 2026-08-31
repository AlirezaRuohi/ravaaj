import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const requestOtp = read("../../app/api/auth/request-otp/route.ts");
const otp = read("../auth/otp.ts");
const challenge = read("../auth/otp-challenge.ts");
const delivery = read("../auth/delivery.ts");
const passwordRecovery = read("../../app/api/auth/password-recovery/route.ts");
const launchReminder = read("../../app/api/launch-reminders/route.ts");
const proxy = read("../../proxy.ts");

test("OTP request rejects cheap bursts before distributed recipient state", () => {
  const localIndex = requestOtp.indexOf("consumeLocalBurstLimit");
  const ipIndex = requestOtp.indexOf('namespace: "otp-request-ip"');
  const issueIndex = requestOtp.indexOf("issueOtpChallenge({");
  assert.ok(localIndex >= 0 && ipIndex > localIndex && issueIndex > ipIndex);
  assert.doesNotMatch(requestOtp, /blockOtpSend|otp-request-cooldown-abuse/);
});

test("recipient denial windows are fixed instead of attacker-refreshable", () => {
  assert.match(otp, /denied traffic never refreshes the TTL/);
  assert.match(otp, /local existing = redis\.call\('TTL', KEYS\[1\]\)/);
  assert.doesNotMatch(otp, /redis\.call\('SET', KEYS\[6\], '1', 'EX'/);
  assert.match(otp, /reason: "blocked" \| "in-flight" \| "cooldown" \| "delivery-unknown" \| "recipient-limit"/);
});

test("recipient budget is charged only after provider delivery is accepted or uncertain", () => {
  const reserveIndex = otp.indexOf("export async function reserveOtpSend");
  const completeIndex = otp.indexOf("export async function completeOtpSend");
  assert.ok(reserveIndex >= 0 && completeIndex > reserveIndex);
  const reserveSource = otp.slice(reserveIndex, completeIndex);
  assert.doesNotMatch(reserveSource, /redis\.call\('INCR', KEYS\[4\]\)/);
  assert.match(otp.slice(completeIndex), /shortCount = redis\.call\('INCR', KEYS\[4\]\)/);
});

test("resends keep one live challenge and uncertain provider outcomes suppress retries", () => {
  assert.match(otp, /data\.challengeId/);
  assert.match(otp, /deriveOtpCode/);
  assert.match(challenge, /error\.kind === "unknown"/);
  assert.match(challenge, /completeOtpSend\(recipient, reservation\.token, "unknown"\)/);
  assert.match(delivery, /A timeout\/network failure does NOT prove that SMS\.ir rejected the send/);
  assert.match(delivery, /response\.status >= 500 \? "unknown" : "rejected"/);
});

test("global provider circuit breaker and cross-route recipient budget cannot be bypassed", () => {
  assert.match(otp, /reserveOtpProviderCapacity/);
  assert.match(challenge, /const recipient = `\$\{channel\}:\$\{destination\}`/);
  assert.match(passwordRecovery, /const recipient = `\$\{normalized\.channel\}:\$\{normalized\.identifier\}`/);
  assert.match(passwordRecovery, /reserveOtpProviderCapacity\(result\.channel\)/);
  assert.doesNotMatch(passwordRecovery, /user-password-recovery-identity/);
  assert.match(launchReminder, /issueOtpChallenge\(\{/);
});

test("coarse proxy burst shield covers public authentication attack surfaces", () => {
  for (const path of [
    "/api/auth/request-otp",
    "/api/auth/verify-otp",
    "/api/auth/password-login",
    "/api/auth/password-recovery",
    "/api/launch-reminders",
  ]) {
    assert.match(proxy, new RegExp(path.replaceAll("/", "\\/")));
  }
  assert.match(proxy, /consumeProxyBurst\(normalizedPath, request\)/);
  assert.match(proxy, /High-cardinality botnets can keep all entries live/);
});
