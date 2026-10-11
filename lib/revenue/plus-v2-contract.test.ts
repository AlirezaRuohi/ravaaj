import assert from "node:assert/strict";
import test from "node:test";
import { getPlusV2Plan, isPaidPlusV2PlanKey, PLUS_V2_PLAN_KEYS, PLUS_V2_PLANS } from "./plus-v2-contract";

test("V2 has exactly one free and three independently defined paid plans", () => {
  assert.deepEqual([...PLUS_V2_PLAN_KEYS], ["free", "discover", "growth", "peak"]);
  assert.equal(isPaidPlusV2PlanKey("discover"), true);
  assert.equal(isPaidPlusV2PlanKey("growth"), true);
  assert.equal(isPaidPlusV2PlanKey("peak"), true);
  assert.equal(isPaidPlusV2PlanKey("pro"), false);
  assert.equal(getPlusV2Plan("pro"), null);
  assert.equal(getPlusV2Plan("__proto__"), null);
});

test("member and media quotas match the proposed catalog", () => {
  assert.deepEqual(PLUS_V2_PLAN_KEYS.map((key) => PLUS_V2_PLANS[key].memberLimit), [1, 1, 3, 5]);
  assert.deepEqual(PLUS_V2_PLAN_KEYS.map((key) => PLUS_V2_PLANS[key].mediaMiBPerContent), [30, 30, 60, 90]);
  assert.deepEqual(PLUS_V2_PLAN_KEYS.map((key) => PLUS_V2_PLANS[key].workspaceStorageMiB), [500, 500, 1024, 2048]);
  assert.ok(PLUS_V2_PLAN_KEYS.every((key) => PLUS_V2_PLANS[key].workspaceCount === 1));
});

test("growth does not unlock discover-only benefits and peak includes both", () => {
  const { discover, growth, peak } = PLUS_V2_PLANS;
  assert.equal(discover.account.earlyPrivateMessages, true);
  assert.equal(discover.account.partnerOffers, true);
  assert.equal(discover.account.productSelectionRequestsPerMonth, 1);
  assert.equal(growth.account.earlyPrivateMessages, false);
  assert.equal(growth.account.partnerOffers, false);
  assert.equal(growth.account.productSelectionRequestsPerMonth, 0);
  assert.equal(peak.account.earlyPrivateMessages, true);
  assert.equal(peak.account.partnerOffers, true);
  assert.equal(peak.account.productSelectionRequestsPerMonth, 1);
  assert.equal(discover.workspace.sevenDayBoostsPerMonth, 0);
  assert.equal(growth.workspace.sevenDayBoostsPerMonth, 1);
  assert.equal(peak.workspace.sevenDayBoostsPerMonth, 3);
});

test("account and workspace service quotas preserve the promised quantities", () => {
  const growth = PLUS_V2_PLANS.growth.workspace;
  const peak = PLUS_V2_PLANS.peak.workspace;
  assert.equal(growth.customReactionsPerContent, 4);
  assert.equal(growth.articlePeriodMonths, 3);
  assert.equal(growth.articleMinConsecutiveMonths, 3);
  assert.equal(peak.articlePeriodMonths, 1);
  assert.equal(peak.articleMinConsecutiveMonths, 1);
  assert.equal(growth.linkedinPostsPerMonth, 1);
  assert.equal(peak.linkedinPostsPerMonth, 2);
  assert.deepEqual([growth.followerCampaignsPerMonth, growth.followerRecipientsPerMonth], [2, 500]);
  assert.deepEqual([peak.followerCampaignsPerMonth, peak.followerRecipientsPerMonth], [6, 2000]);
  assert.deepEqual([growth.consultationMinutesPerMonth, peak.consultationMinutesPerMonth], [20, 45]);
  assert.equal(growth.weeklyPerformanceDigest, false);
  assert.equal(peak.weeklyPerformanceDigest, true);
});
