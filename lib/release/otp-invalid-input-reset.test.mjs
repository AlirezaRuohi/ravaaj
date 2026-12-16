import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("OTP verification reports an explicit invalid-code response without mistaking rate limits for wrong codes", () => {
  const verification = source("lib/auth/otp.ts");
  const api = source("app/api/auth/verify-otp/route.ts");
  assert.match(verification, /reason: "invalid_code"/);
  assert.match(verification, /reason: "attempts_exhausted"/);
  assert.match(verification, /reason: "expired"/);
  assert.match(api, /otpResult\.reason === "invalid_code" \? "OTP_INVALID_CODE" : undefined/);
  assert.match(api, /if \(!ipLimit\.allowed\) return rateLimitResponse/);
});

test("incorrect OTP clears all digits and restores first input focus in all authentication UIs", () => {
  const cases = [
    ["components/auth/AuthModal.tsx", "setOtp", "otpRefs"],
    ["components/auth/AuthFlowClient.tsx", "setCode", "otpInputRefs"],
    ["app/auth2/AuthFlowClient.tsx", "setCode", "otpRefs"],
  ];
  for (const [file, setter, ref] of cases) {
    const src = source(file);
    assert.match(src, /data\.code === "OTP_INVALID_CODE"/, file);
    assert.ok(src.includes(`${setter}(Array(OTP_LENGTH).fill(""));`), file);
    assert.ok(src.includes(`window.requestAnimationFrame(() => ${ref}.current[0]?.focus());`), file);
    assert.match(src, /disabled=\{loading \|\| lockedFor > 0\}/, file);
  }
});

test("auto-verifying OTP forms can retry automatically after an invalid code", () => {
  for (const file of ["components/auth/AuthModal.tsx", "app/auth2/AuthFlowClient.tsx"]) {
    const src = source(file);
    assert.match(src, /if \(data\.code === "OTP_INVALID_CODE"\) \{[\s\S]*?autoVerifyAvailableRef\.current = true;/, file);
    assert.match(src, /autoVerifyInFlightRef\.current = false/, file);
  }
});

test("OTP request and verification expose independent busy states", () => {
  for (const file of ["components/auth/AuthFlowClient.tsx", "app/auth2/AuthFlowClient.tsx", "components/auth/AuthModal.tsx"]) {
    const src = source(file);
    assert.match(src, /async function requestOtp\(\)[\s\S]*?setPendingAction\("request-code"\)/, file);
    assert.match(src, /async function verify(?:Otp)?\([\s\S]*?setPendingAction\("verify-code"\)/, file);
    assert.match(src, /<(?:RefreshCw|RotateCcw)[^>]*requestingCode \? "motion-safe:animate-spin"/, file);
    assert.match(src, /verifyingCode \? <Loader2/, file);
  }
});
