import assert from "node:assert/strict";
import test from "node:test";
import {
  readPlusV2PurchaseQuote, plusV2AddUtcMonths, verifyPlusV2Purchase,
  plusV2CompletedConsecutiveMonths, plusV2ChangePolicy,
} from "./plus-v2-billing-policy";
import type { PlusV2PurchaseQuote, PlusV2PriceSnapshot } from "./plus-v2-billing-policy";
import type { PlusV2SubscriptionSnapshot } from "./plus-v2-access";

const date = (s: string) => new Date(s);
const start = date("2026-10-12T08:00:00Z");
const quote: PlusV2PurchaseQuote = {
  planKey: "growth", termMonths: 3, ownerUserId: "owner", workspaceId: "workspace-1",
  billingWorkspaceId: "workspace-1", amount: 1_200_000, currency: "IRT", priceVersion: 2,
};
const price: PlusV2PriceSnapshot = {
  planKey: "growth", termMonths: 3, amount: 1_200_000,
  currency: "IRT", priceVersion: 2, approvedAt: start, active: true,
};
const evaluate = (input: Partial<Parameters<typeof verifyPlusV2Purchase>[0]> = {}) => verifyPlusV2Purchase({
  quote, price, periodStart: start, legacyPro: [], existingV2: [], ...input,
});

test("quote parser rejects client-controlled malformed terms, scopes, and prices", () => {
  assert.deepEqual(readPlusV2PurchaseQuote({ plusV2Quote: quote }), quote);
  for (const value of [
    {}, { plusV2Quote: { ...quote, termMonths: 2 } },
    { plusV2Quote: { ...quote, amount: 0 } },
    { plusV2Quote: { ...quote, priceVersion: -1 } },
    { plusV2Quote: { ...quote, currency: "USD" } },
    { plusV2Quote: { ...quote, workspaceId: "other" } },
    { plusV2Quote: { ...quote, planKey: "pro" } },
    { plusV2Quote: { ...quote, planKey: "discover", workspaceId: "workspace-1" } },
  ]) assert.equal(readPlusV2PurchaseQuote(value), null);
  assert.equal(readPlusV2PurchaseQuote({ plusV2Quote: { ...quote, planKey: "discover", workspaceId: null } })?.planKey, "discover");
});

test("all terms are calendar-month anchored and leap years are safe", () => {
  const jan31 = date("2027-01-31T10:00:00Z");
  assert.equal(plusV2AddUtcMonths(jan31, 1).toISOString(), "2027-02-28T10:00:00.000Z");
  assert.equal(plusV2AddUtcMonths(jan31, 3).toISOString(), "2027-04-30T10:00:00.000Z");
  assert.equal(plusV2AddUtcMonths(date("2028-01-31T10:00:00Z"), 1).toISOString(), "2028-02-29T10:00:00.000Z");
  assert.equal(plusV2AddUtcMonths(start, 6).toISOString(), "2027-04-12T08:00:00.000Z");
  assert.equal(plusV2AddUtcMonths(start, 12).toISOString(), "2027-10-12T08:00:00.000Z");
});

test("purchase requires approved exact quote, never invented prices", () => {
  assert.deepEqual(evaluate(), { ok: true, periodEnd: date("2027-01-12T08:00:00Z") });
  assert.deepEqual(evaluate({ price: null }), { ok: false, reason: "price_not_approved" });
  assert.deepEqual(evaluate({ price: { ...price, active: false } }), { ok: false, reason: "price_not_approved" });
  assert.deepEqual(evaluate({ price: { ...price, amount: price.amount + 1 } }), { ok: false, reason: "price_mismatch" });
  assert.deepEqual(evaluate({ price: { ...price, priceVersion: 3 } }), { ok: false, reason: "price_mismatch" });
  assert.deepEqual(evaluate({ price: { ...price, termMonths: 6 } }), { ok: false, reason: "price_mismatch" });
});

test("legacy paid pro and V2 scopes cannot overlap; nonoverlapping discover and growth can coexist", () => {
  const legacy = [{ workspaceId: "workspace-1", status: "active", currentPeriodStart: start, currentPeriodEnd: date("2026-11-01T00:00:00Z") }];
  assert.deepEqual(evaluate({ legacyPro: legacy }), { ok: false, reason: "legacy_pro_overlap" });
  assert.equal(evaluate({ legacyPro: [{ ...legacy[0], status: "canceled" }] }).ok, true);
  const existingV2: PlusV2SubscriptionSnapshot[] = [{
    id: "disc", ownerUserId: "owner", workspaceId: null, planKey: "discover",
    billingCycle: "monthly", status: "active", currentPeriodStart: start, currentPeriodEnd: date("2026-11-12T08:00:00Z"),
  }];
  assert.equal(evaluate({ existingV2 }).ok, true);
  assert.deepEqual(evaluate({ existingV2: [{ ...existingV2[0], planKey: "growth", workspaceId: "workspace-1" }] }),
    { ok: false, reason: "workspace_overlap" });
  assert.deepEqual(evaluate({ quote: { ...quote, planKey: "peak" }, price: { ...price, planKey: "peak" }, existingV2 }),
    { ok: false, reason: "account_overlap" });
});

test("no automatic prorated plan switch, existing data never removed by downgrade", () => {
  assert.deepEqual(plusV2ChangePolicy(date("2026-11-12T00:00:00Z")), {
    proration: "unsupported", schedule: "after_current_period",
    effectiveNotBefore: date("2026-11-12T00:00:00Z"),
    deleteExistingContent: false, requireNewVerifiedPurchase: true,
  });
});

test("paid continuous membership only counts uninterrupted completed calendar months", () => {
  const base = { planKey: "growth", workspaceId: "team", accessSource: "paid", status: "expired",
    currentPeriodStart: date("2026-01-31T00:00:00Z"), currentPeriodEnd: date("2026-02-28T00:00:00Z") };
  const march = { ...base, status: "active", currentPeriodStart: base.currentPeriodEnd,
    currentPeriodEnd: date("2026-05-31T00:00:00Z") };
  assert.equal(plusV2CompletedConsecutiveMonths([base, march], { planKey: "growth", workspaceId: "team" }, date("2026-04-30T00:00:00Z")), 3);
  assert.equal(plusV2CompletedConsecutiveMonths([base, { ...march, currentPeriodStart: date("2026-03-01T00:00:00Z") }], { planKey: "growth", workspaceId: "team" }, date("2026-04-01T00:00:00Z")), 1);
  assert.equal(plusV2CompletedConsecutiveMonths([{ ...march, accessSource: "gift" }], { planKey: "growth", workspaceId: "team" }, date("2026-04-30T00:00:00Z")), 0);
});
