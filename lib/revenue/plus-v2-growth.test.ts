import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { growthQuotaStatusCounts, growthMonthsBack, hasContinuousGrowthAccess, growthV2Enabled, GROWTH_KINDS, growthIncludedQuotaWindow } from "./plus-v2-growth";
import { PLUS_V2_PLANS } from "./plus-v2-contract";
import { GROWTH_CAPACITY_ENTITY, GROWTH_SLOT_KINDS, isGrowthSlotKind, normalizeGrowthSlotCapacity } from "./plus-v2-growth-capacity";
import type { PlusV2SubscriptionSnapshot } from "./plus-v2-access";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const row = (from: string, to: string, status = "active"): PlusV2SubscriptionSnapshot => ({
  id: from, ownerUserId: "maker", workspaceId: "w", planKey: "growth", status, billingCycle: "monthly",
  currentPeriodStart: new Date(from), currentPeriodEnd: new Date(to),
});

test("phase4 flag defaults OFF and kinds have no unrecognized services", () => {
  const old = process.env.RAWAG_PLUS_V2_GROWTH_ENABLED;
  try { delete process.env.RAWAG_PLUS_V2_GROWTH_ENABLED; assert.equal(growthV2Enabled(), false); }
  finally { if (old === undefined) delete process.env.RAWAG_PLUS_V2_GROWTH_ENABLED;
    else process.env.RAWAG_PLUS_V2_GROWTH_ENABLED = old; }
  assert.deepEqual(GROWTH_KINDS, ["boost", "linkedin", "article", "followers", "consultation"]);
});

test("growth and peak quotas are independent, capped and not additive", () => {
  const growth = PLUS_V2_PLANS.growth.workspace, peak = PLUS_V2_PLANS.peak.workspace;
  assert.equal(growth.sevenDayBoostsPerMonth, 1);
  assert.equal(peak.sevenDayBoostsPerMonth, 3);
  assert.equal(growth.linkedinPostsPerMonth, 1);
  assert.equal(peak.linkedinPostsPerMonth, 2);
  assert.equal(growth.articlesPerPeriod, 1);
  assert.equal(growth.articleMinConsecutiveMonths, 1);
  assert.equal(peak.articleMinConsecutiveMonths, 1);
  assert.equal(growth.followerCampaignsPerMonth, 2);
  assert.equal(peak.followerCampaignsPerMonth, 6);
  assert.equal(growth.followerRecipientsPerMonth, 500);
  assert.equal(peak.followerRecipientsPerMonth, 2000);
  assert.equal(growth.consultationMinutesPerMonth, 20);
  assert.equal(peak.consultationMinutesPerMonth, 45);
});

test("quota cancellation restores pending quota but approved and fulfilled items remain counted", () => {
  for (const status of ["pending", "approved", "scheduled", "fulfilled"]) assert.equal(growthQuotaStatusCounts(status), true);
  for (const status of ["canceled", "rejected", "unknown"]) assert.equal(growthQuotaStatusCounts(status), false);
});

test("three-month continuity tolerates adjacent renewal periods, rejects gaps and refunds", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  assert.equal(hasContinuousGrowthAccess([
    row("2026-03-15T12:00:00Z", "2026-04-15T12:00:00Z", "expired"),
    row("2026-04-15T12:00:00Z", "2026-05-15T12:00:00Z", "expired"),
    row("2026-05-15T12:00:00Z", "2026-07-15T12:00:00Z"),
  ], now), true);
  assert.equal(hasContinuousGrowthAccess([
    row("2026-03-15T12:00:00Z", "2026-04-15T12:00:00Z", "expired"),
    row("2026-04-16T12:00:00Z", "2026-07-15T12:00:00Z"),
  ], now), false);
  assert.equal(hasContinuousGrowthAccess([row("2026-01-01T00:00:00Z", "2026-07-01T00:00:00Z", "canceled")], now), false);
  assert.equal(hasContinuousGrowthAccess([row("2026-03-15T12:00:00Z", "2026-07-15T12:00:00Z")], now), true);
});

test("UTC month subtraction does not overflow on end-of-month dates", () => {
  assert.equal(growthMonthsBack(new Date("2026-05-31T08:00:00Z"), 3).toISOString(), "2026-02-28T08:00:00.000Z");
  assert.equal(growthMonthsBack(new Date("2024-05-31T08:00:00Z"), 3).toISOString(), "2024-02-29T08:00:00.000Z");
});

test("growth reservation and delivery are server-owned transactional operations", () => {
  const logic = source("./plus-v2-growth.ts");
  const schema = source("../../prisma/schema.prisma");
  const migration = source("../../prisma/migrations/20261012133000_plus_v2_phase4_growth_services/migration.sql");
  assert.ok(logic.includes("pg_advisory_xact_lock"));
  assert.ok(logic.includes("TransactionIsolationLevel.Serializable"));
  assert.ok(logic.includes("workspaceId_idempotencyKey"));
  assert.ok(logic.includes("plusV2MonthlyQuotaWindow"));
  assert.ok(logic.includes("consentConfirmed"));
  assert.ok(logic.includes("optedIn: true"));
  assert.ok(logic.includes("workspaceFollower.findMany"));
  assert.ok(logic.includes('status: "active"'));
  assert.ok(logic.includes("dedupeKey:"));
  assert.ok(logic.includes("skipDuplicates: true"));
  assert.ok(logic.includes("CAPACITY_NOT_CONFIGURED"));
  assert.ok(logic.includes("PROOF_REQUIRED"));
  assert.match(schema, /model PlusV2GrowthRequest/);
  assert.match(schema, /model PlusV2GrowthConsent/);
  assert.match(schema, /model PlusV2GrowthDelivery/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE/);
  assert.match(migration, /"deliveredRecipients" >= 0/);
});

test("growth user and admin APIs are authorized, rate-limited and same-origin", () => {
  const user = source("../../app/api/me/revenue/plus-v2/growth/route.ts");
  const admin = source("../../app/api/admin/plus-v2/growth/route.ts");
  const consent = source("../../app/api/plus-v2/growth/consent/route.ts");
  assert.ok(user.includes("getSessionUserId") && user.includes("isSameOriginMutation") && user.includes("consumeRateLimit"));
  assert.ok(admin.includes('hasPermission(a, "settings.manage")') && admin.includes("appendAdminAudit"));
  assert.ok(consent.includes("getSessionUserId") && consent.includes("isSameOriginMutation"));
});

test("boost, article, LinkedIn and consultation use one allowance per subscription purchase; followers remain monthly", () => {
  const grant = row("2026-01-15T00:00:00Z", "2026-04-15T00:00:00Z");
  const now = new Date("2026-03-20T00:00:00Z");
  for (const kind of ["boost", "linkedin", "article", "consultation"] as const) {
    const window = growthIncludedQuotaWindow(kind, grant, now);
    assert.equal(window?.start.toISOString(), "2026-01-15T00:00:00.000Z");
    assert.equal(window?.end.toISOString(), "2026-04-15T00:00:00.000Z");
    assert.equal(window?.subscriptionId, grant.id);
  }
  const follower = growthIncludedQuotaWindow("followers", grant, now);
  assert.equal(follower?.start.toISOString(), "2026-03-15T00:00:00.000Z");
  assert.equal(follower?.end.toISOString(), "2026-04-15T00:00:00.000Z");
  assert.equal(growthIncludedQuotaWindow("boost", { ...grant, status: "expired" }, now), null);
});

test("phase 5 capacity is safely disabled by default and rejects invalid slot settings", () => {
  assert.equal(GROWTH_CAPACITY_ENTITY, "rawag_plus_v2_growth_capacity");
  assert.deepEqual(GROWTH_SLOT_KINDS, ["boost", "consultation"]);
  assert.equal(isGrowthSlotKind("boost"), true);
  assert.equal(isGrowthSlotKind("article"), false);
  for (const value of [null, undefined, [], {}, { slots: "10" }, { slots: -1 }, { slots: 101 }, { slots: 1.5 }]) {
    assert.equal(normalizeGrowthSlotCapacity(value), 0);
  }
  assert.equal(normalizeGrowthSlotCapacity({ slots: 0 }), 0);
  assert.equal(normalizeGrowthSlotCapacity({ slots: 1 }), 1);
  assert.equal(normalizeGrowthSlotCapacity({ slots: 100 }), 100);
});

test("phase 5 growth capacity is admin-owned, version checked and delivery counts persisted recipients only", () => {
  const logic = source("./plus-v2-growth.ts");
  const admin = source("../../app/api/admin/plus-v2/growth/route.ts");
  const ui = source("../../app/admin/plus-v2/growth/GrowthAdminClient.tsx");
  const capacity = source("./plus-v2-growth-capacity.ts");
  assert.ok(logic.includes("await growthSlotCapacity(tx"));
  assert.ok(!logic.includes("Number(process.env[name])"));
  assert.ok(logic.includes("recordedDeliveries = deliveries.count"));
  assert.ok(logic.includes("request.deliveredRecipients + recordedDeliveries"));
  assert.ok(logic.includes("details: { delivered: recordedDeliveries"));
  assert.ok(capacity.includes("adminRecord.findUnique"));
  assert.ok(admin.includes("expectedUpdatedAt") && admin.includes("STALE_CAPACITY"));
  assert.ok(admin.includes("plus_v2_growth_capacity_update") && admin.includes("appendAdminAudit"));
  assert.ok(admin.includes('hasPermission(a, "settings.manage")'));
  assert.ok(ui.includes("saveCapacity") && ui.includes("cursor-pointer"));
});
