import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const policy = read("../auth/otp-policy.ts");
const otp = read("../auth/otp.ts");
const delivery = read("../auth/delivery.ts");
const emailTemplate = read("../communications/email-template.ts");
const rateLimit = read("../security/rate-limit.ts");
const requestOtp = read("../../app/api/auth/request-otp/route.ts");
const authFlow = read("../../components/auth/AuthFlowClient.tsx");
const authFlow2 = read("../../app/auth2/AuthFlowClient.tsx");
const authModal = read("../../components/auth/AuthModal.tsx");
const passwordRecovery = read("../../app/auth/password/forgot/PasswordRecoveryClient.tsx");
const envExample = read("../../.env.example");
const proxy = read("../../proxy.ts");

test("public OTP lifecycle defaults to one 90-second product timing", () => {
  assert.match(policy, /return 90;/);
  assert.match(policy, /challengeTtlSeconds: OTP_TIMING_SECONDS/);
  assert.match(policy, /resendCooldownSeconds: OTP_TIMING_SECONDS/);
  assert.match(policy, /deliveryUncertainSeconds: OTP_TIMING_SECONDS/);
  assert.match(policy, /sendReservationSeconds: OTP_TIMING_SECONDS/);
  assert.match(envExample, /OTP_TIMING_SECONDS="90"/);
  assert.doesNotMatch(envExample, /OTP_TTL_SECONDS=/);
  assert.doesNotMatch(envExample, /OTP_SEND_COOLDOWN_SECONDS=/);
  assert.match(otp, /const OTP_TTL_SECONDS = OTP_POLICY\.challengeTtlSeconds/);
});

test("login email receives the live OTP expiry and uses concise human copy", () => {
  assert.match(requestOtp, /deliver:\s*\(code,\s*expiresIn\)\s*=>\s*deliverOtp\(result\.channel,\s*result\.identifier,\s*code,\s*expiresIn\)/);
  assert.match(delivery, /expiresInSeconds\?: number/);
  assert.match(delivery, /safeSeconds < 120/);
  assert.match(delivery, /sendEmailOtp\(identifier, code, \{ expiresInSeconds \}\)/);
  assert.match(delivery, /کد ورودت آماده است/);
  assert.match(delivery, /اگر خودت این درخواست را ثبت نکردی/);
  assert.match(delivery, /کد ورود رواج: \${input\.code}/);
  assert.match(delivery, /const previewLine = isLogin/);
  assert.match(delivery, /renderRawagEmail/);
  assert.match(emailTemplate, /display:none;max-height:0;overflow:hidden/);
  assert.match(emailTemplate, /dir="ltr"/);
});

test("short user timer does not weaken longer anti-abuse budgets", () => {
  assert.match(policy, /requestIpWindowSeconds: 15 \* 60/);
  assert.match(policy, /recipientShortWindowSeconds: 15 \* 60/);
  assert.match(policy, /recipientDailyWindowSeconds: 24 \* 60 \* 60/);
  assert.match(policy, /recipientShortLimit/);
  assert.match(policy, /recipientDailyLimit/);
  assert.match(policy, /manualBlockSeconds: 15 \* 60/);
});

test("blocked actors become cheaper over time instead of burning Redis on every retry", () => {
  assert.match(rateLimit, /rawagLocalRateLimitDenials/);
  assert.match(rateLimit, /if \(localDeny\.resetAt > now\)/);
  assert.match(rateLimit, /current >= tonumber\(ARGV\[2\]\)/);
  assert.match(rateLimit, /Requests already over budget must not keep mutating Redis/);
  assert.match(rateLimit, /localRateLimitDenials\.set/);
});

test("OTP API owns resend timing and clients consume the returned contract", () => {
  assert.match(requestOtp, /resendAfter: issued\.resendAfter/);
  for (const client of [authFlow, authFlow2, authModal, passwordRecovery]) {
    assert.match(client, /resendAfter/);
  }
  assert.doesNotMatch(authFlow, /setResendIn\(60\)/);
  assert.doesNotMatch(authFlow2, /setResendIn\(60\)/);
  assert.match(authModal, /DEFAULT_RESEND_AFTER = 90/);
});

test("cheap proxy and local burst shields execute before distributed Redis state", () => {
  assert.match(proxy, /OTP_POLICY\.requestProxyBurstLimit/);
  const localIndex = requestOtp.indexOf("consumeLocalBurstLimit");
  const distributedIndex = requestOtp.indexOf('namespace: "otp-request-ip"');
  const issueIndex = requestOtp.indexOf("issueOtpChallenge({");
  assert.ok(localIndex >= 0 && distributedIndex > localIndex && issueIndex > distributedIndex);
});
