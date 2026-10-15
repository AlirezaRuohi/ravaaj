import assert from "node:assert/strict";
import test from "node:test";
import {
  checkPlusV2Activation,
  isEffectiveV2Subscription,
  plusV2MonthlyQuotaWindow,
  resolvePlusV2Access,
  type PlusV2SubscriptionSnapshot,
} from "./plus-v2-access";

const date = (s: string) => new Date(s);
const at = date("2026-10-11T12:00:00Z");
function record(overrides: Partial<PlusV2SubscriptionSnapshot> = {}): PlusV2SubscriptionSnapshot {
  return {
    id: "sub-1", ownerUserId: "owner", workspaceId: null,
    planKey: "discover", status: "active", billingCycle: "monthly",
    currentPeriodStart: date("2026-10-01T00:00:00Z"),
    currentPeriodEnd: date("2026-11-01T00:00:00Z"),
    ...overrides,
  };
}

test("discover belongs to its user, growth belongs to the workspace, peak grants both only to purchaser", () => {
  const discover = record();
  const growth = record({ id: "sub-2", planKey: "growth", workspaceId: "team", ownerUserId: "owner" });
  const purchaser = resolvePlusV2Access({ userId: "owner", workspaceId: "team", subscriptions: [discover, growth], now: at });
  assert.equal(purchaser.account.earlyPrivateMessages, true);
  assert.equal(purchaser.account.productSelectionRequestsPerMonth, 1);
  assert.equal(purchaser.workspace.sevenDayBoostsPerMonth, 1);
  assert.equal(purchaser.workspaceLimits.managingMembers, 3);

  const teammate = resolvePlusV2Access({ userId: "colleague", workspaceId: "team", subscriptions: [discover, growth], now: at });
  assert.equal(teammate.account.earlyPrivateMessages, false);
  assert.equal(teammate.account.adFree, false);
  assert.equal(teammate.workspace.sevenDayBoostsPerMonth, 1);
  const peak = record({ id: "sub-3", planKey: "peak", workspaceId: "team" });
  const peakMember = resolvePlusV2Access({ userId: "colleague", workspaceId: "team", subscriptions: [peak], now: at });
  assert.equal(peakMember.account.partnerOffers, false);
  assert.equal(peakMember.workspace.sevenDayBoostsPerMonth, 3);
  const peakBuyer = resolvePlusV2Access({ userId: "owner", workspaceId: "team", subscriptions: [peak], now: at });
  assert.equal(peakBuyer.account.partnerOffers, true);
  assert.equal(peakBuyer.workspaceLimits.managingMembers, 5);
});

test("expired, future, canceled, malformed, and legacy rows never grant V2 access", () => {
  const base = record();
  const variants = [
    record({ status: "canceled" }),
    record({ currentPeriodEnd: at }),
    record({ currentPeriodStart: date("2026-11-01T00:00:00Z"), currentPeriodEnd: date("2026-12-01T00:00:00Z") }),
    record({ planKey: "pro" }),
    record({ workspaceId: "team" }),
    record({ currentPeriodEnd: date("2026-09-30T00:00:00Z") }),
  ];
  assert.equal(isEffectiveV2Subscription(base, at), true);
  for (const sub of variants) assert.equal(isEffectiveV2Subscription(sub, at), false);
  const access = resolvePlusV2Access({ userId: "owner", workspaceId: "team", subscriptions: variants, now: at });
  assert.equal(access.workspacePlanKey, "free");
  assert.equal(access.account.earlyPrivateMessages, false);
});

test("activation blocks overlapping periods per account and per workspace", () => {
  const discover = record();
  const growth = record({ id: "growth", planKey: "growth", workspaceId: "team" });
  const peak = record({ id: "peak", planKey: "peak", workspaceId: "team" });
  assert.deepEqual(checkPlusV2Activation(peak, [discover]), { ok: false, reason: "account_overlap" });
  assert.deepEqual(checkPlusV2Activation(peak, [growth]), { ok: false, reason: "workspace_overlap" });
  assert.deepEqual(checkPlusV2Activation(growth, [discover]), { ok: true });
  assert.deepEqual(checkPlusV2Activation(growth, [record({ id: "other", planKey: "growth", workspaceId: "another-team" })]), { ok: true });
  assert.deepEqual(checkPlusV2Activation(record({ id: "next", currentPeriodStart: date("2026-11-01T00:00:00Z"), currentPeriodEnd: date("2026-12-01T00:00:00Z") }), [discover]), { ok: true });
  assert.deepEqual(checkPlusV2Activation(record({ planKey: "pro" }), []), { ok: false, reason: "invalid_plan" });
  assert.deepEqual(checkPlusV2Activation(record({ planKey: "peak" }), []), { ok: false, reason: "invalid_scope" });
  assert.deepEqual(checkPlusV2Activation(record({ currentPeriodEnd: date("2026-09-01T00:00:00Z") }), []), { ok: false, reason: "invalid_period" });
});

test("annual membership renews monthly service buckets on anchored UTC dates", () => {
  const annual = record({
    billingCycle: "yearly",
    currentPeriodStart: date("2027-01-31T10:00:00Z"),
    currentPeriodEnd: date("2028-01-31T10:00:00Z"),
  });
  const feb = plusV2MonthlyQuotaWindow(annual, date("2027-02-28T10:00:00Z"));
  assert.equal(feb?.start.toISOString(), "2027-02-28T10:00:00.000Z");
  assert.equal(feb?.end.toISOString(), "2027-03-31T10:00:00.000Z");
  const march = plusV2MonthlyQuotaWindow(annual, date("2027-03-31T10:00:00Z"));
  assert.equal(march?.start.toISOString(), "2027-03-31T10:00:00.000Z");
  const last = plusV2MonthlyQuotaWindow(annual, date("2028-01-30T10:00:00Z"));
  assert.equal(last?.end.toISOString(), "2028-01-31T10:00:00.000Z");
  assert.equal(plusV2MonthlyQuotaWindow(annual, date("2028-01-31T10:00:00Z")), null);
});
