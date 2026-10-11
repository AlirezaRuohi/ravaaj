import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

function source(path: string) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

test("V2 term quote never starts payment or trusts a browser amount", () => {
  const route = source("../../app/api/me/revenue/plus-v2/quote/route.ts");
  assert.ok(route.includes("prisma.plusV2Price.findUnique"));
  assert.ok(route.includes("isPaidPlusV2PlanKey"));
  assert.ok(route.includes("isPlusV2TermMonths"));
  assert.ok(route.includes("assertRevenueFinanceRole"));
  assert.ok(route.includes("checkoutAvailable: false"));
  assert.ok(route.includes("PLUS_V2_CHECKOUT_DISABLED"));
  assert.doesNotMatch(route, /prisma\.payment\.create/);
  assert.doesNotMatch(route, /finalizePaymentAttempt/);
});

test("V2 account subscriptions can only be read and canceled by the owner", () => {
  const route = source("../../app/api/me/revenue/plus-v2/subscriptions/route.ts");
  const service = source("./plus-v2-billing.ts");
  assert.ok(route.includes("where: { ownerUserId: userId }"));
  assert.ok(route.includes("origin !== new URL(request.url).origin"));
  assert.ok(route.includes('authenticatedWriteRateLimit("plus-v2-cancel"'));
  assert.ok(route.includes("schedulePlusV2Cancellation({ subscriptionId, actorUserId: userId })"));
  assert.ok(service.includes("sub.ownerUserId !== input.actorUserId"));
  assert.ok(service.includes("cancelAtPeriodEnd: true"));
  assert.ok(service.includes("cancel_at_period_end_requested"));
});
