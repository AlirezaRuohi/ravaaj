import assert from "node:assert/strict";
import test from "node:test";
import {
  campaignStopRequiredPermissions,
  campaignStopReviewSchema,
  normalizeCampaignStopFinancialDecision,
} from "./campaign-stop-policy";

test("approving a stop request requires a final financial decision", () => {
  assert.equal(campaignStopReviewSchema.safeParse({ decision: "approve", refundDecision: "review" }).success, false);
  assert.equal(campaignStopReviewSchema.safeParse({ decision: "approve" }).success, false);
  assert.equal(campaignStopReviewSchema.safeParse({ decision: "approve", refundDecision: "refund_all" }).success, true);
  assert.equal(normalizeCampaignStopFinancialDecision({ decision: "approve", refundDecision: "review" }), null);
});

test("financial stop decisions carry their own permission", () => {
  assert.deepEqual(campaignStopRequiredPermissions({ decision: "approve", refundDecision: "refund_all" }), [
    "campaigns.manage_status",
    "payments.refund",
  ]);
  assert.deepEqual(campaignStopRequiredPermissions({ decision: "approve", refundDecision: "settle_collected" }), [
    "campaigns.manage_status",
    "settlements.pay",
  ]);
  assert.deepEqual(campaignStopRequiredPermissions({ decision: "reject", refundDecision: "review" }), [
    "campaigns.manage_status",
  ]);
});
