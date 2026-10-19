import test from "node:test";
import assert from "node:assert/strict";
import { newReferralVisitorId, validReferralVisitorId } from "./referral-analytics";

test("referral visitor identifiers are opaque UUID v4 and do not collide", () => {
  const first = newReferralVisitorId();
  const second = newReferralVisitorId();
  assert.equal(validReferralVisitorId(first), true);
  assert.equal(validReferralVisitorId(second), true);
  assert.notEqual(first, second);
});

test("visitor cookie validation rejects missing and malicious values", () => {
  for (const value of [undefined, "", "javascript:alert(1)", "x".repeat(500), "00000000-0000-0000-0000-000000000000"]) {
    assert.equal(validReferralVisitorId(value), false);
  }
});
