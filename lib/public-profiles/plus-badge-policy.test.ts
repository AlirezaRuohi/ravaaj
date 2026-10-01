import assert from "node:assert/strict";
import test from "node:test";
import { SubscriptionStatus } from "@prisma/client";
import { isEffectivePlusSubscription } from "@/lib/public-profiles/plus-badge-policy";

const now = new Date("2026-10-01T12:00:00.000Z");

test("Plus badge is true only for an effective pro subscription", () => {
  assert.equal(isEffectivePlusSubscription({
    planKey: "pro", status: SubscriptionStatus.active,
    currentPeriodStart: new Date("2026-09-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-11-01T00:00:00.000Z"),
  }, now), true);
  assert.equal(isEffectivePlusSubscription({
    planKey: "free", status: SubscriptionStatus.active,
    currentPeriodStart: new Date("2026-09-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-11-01T00:00:00.000Z"),
  }, now), false);
});

test("Plus badge uses a start-inclusive and end-exclusive period", () => {
  assert.equal(isEffectivePlusSubscription({
    planKey: "pro", status: SubscriptionStatus.trialing,
    currentPeriodStart: now,
    currentPeriodEnd: new Date("2026-10-02T12:00:00.000Z"),
  }, now), true);
  assert.equal(isEffectivePlusSubscription({
    planKey: "pro", status: SubscriptionStatus.active,
    currentPeriodStart: new Date("2026-09-01T00:00:00.000Z"),
    currentPeriodEnd: now,
  }, now), false);
});
