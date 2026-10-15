import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describePlusV2Subscription, type PlusV2SubscriptionView } from "./plus-v2-subscription-presentation";

const now = new Date("2026-10-15T12:00:00.000Z");
const row: PlusV2SubscriptionView = {
  status: "active",
  currentPeriodStart: "2026-10-01T00:00:00.000Z",
  currentPeriodEnd: "2026-11-01T00:00:00.000Z",
  cancelAtPeriodEnd: false,
  accessSource: "paid",
  sourcePayment: {
    status: "success", providerVerified: true, verifiedAt: "2026-10-01T00:00:00.000Z",
    refundedAt: null, amount: 198000, currency: "IRT",
  },
};

test("phase7 allows cancellation request only for active or trialing periods", () => {
  assert.equal(describePlusV2Subscription(row, now).canRequestCancellation, true);
  assert.equal(describePlusV2Subscription({ ...row, status: "trialing" }, now).canRequestCancellation, true);
  for (const status of ["expired", "canceled", "pending", "unknown"]) {
    assert.equal(describePlusV2Subscription({ ...row, status }, now).canRequestCancellation, false);
  }
  assert.equal(describePlusV2Subscription({ ...row, cancelAtPeriodEnd: true }, now).canRequestCancellation, false);
  assert.equal(describePlusV2Subscription(row, new Date("2026-11-01T00:00:00.000Z")).canRequestCancellation, false);
  assert.equal(describePlusV2Subscription(row, new Date("2026-09-30T00:00:00.000Z")).canRequestCancellation, false);
  assert.equal(describePlusV2Subscription({ ...row, currentPeriodEnd: "bad-date" }, now).canRequestCancellation, false);
});

test("phase7 cannot describe a mock, unverified, expired or refunded record as verified", () => {
  assert.equal(describePlusV2Subscription(row, now).paymentLabel, "پرداخت ثبت و تأیید شده");
  assert.notEqual(describePlusV2Subscription({ ...row, sourcePayment: { ...row.sourcePayment!, verifiedAt: null } }, now).paymentLabel, "پرداخت ثبت و تأیید شده");
  assert.notEqual(describePlusV2Subscription({ ...row, sourcePayment: { ...row.sourcePayment!, providerVerified: false } }, now).paymentLabel, "پرداخت ثبت و تأیید شده");
  assert.equal(describePlusV2Subscription({ ...row, sourcePayment: null }, now).paymentLabel, "بدون سابقه پرداخت متصل");
  assert.equal(describePlusV2Subscription({ ...row, accessSource: "gift" }, now).paymentLabel, "در انتظار بررسی پرداخت");
  assert.equal(describePlusV2Subscription({ ...row, sourcePayment: { ...row.sourcePayment!, status: "refunded", refundedAt: "2026-10-10T00:00:00.000Z" } }, now).paymentLabel, "بازپرداخت ثبت شده");
});

test("phase7 subscription UI uses authenticated GET, same-origin POST, inline confirmation and no paid checkout", () => {
  const file = readFileSync(join(process.cwd(), "app/(dashboard)/me/revenue/plus-v2/subscriptions/SubscriptionManagerClient.tsx"), "utf8");
  assert.match(file, /api\/me\/revenue\/plus-v2\/subscriptions/);
  assert.match(file, /method: "POST"/);
  assert.match(file, /credentials: "same-origin"/);
  assert.match(file, /aria-live="polite"/);
  assert.match(file, /confirmingId/);
  assert.doesNotMatch(file, /\/api\/payments|method: "DELETE"/);
});
