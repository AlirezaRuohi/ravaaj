import assert from "node:assert/strict";
import test from "node:test";
import { calculateSettlement, canAcceptCampaignPayment, closeCampaign, normalizePrivacyMode, rewardNeedsShipping } from "./campaign-finance";

test("all-or-nothing refunds when target is not reached", () => {
  assert.deepEqual(closeCampaign({ fundingModel: "all-or-nothing", collected: 90, target: 100 }), {
    lifecycle: "failed",
    fundStatus: "refunding",
    refund: true,
  });
});

test("all-or-nothing becomes eligible for settlement after reaching target", () => {
  assert.equal(closeCampaign({ fundingModel: "all-or-nothing", collected: 100, target: 100 }).fundStatus, "settlement_pending");
});

test("keep-what-you-raise settles any positive amount", () => {
  assert.equal(closeCampaign({ fundingModel: "keep-what-you-raise", collected: 1, target: 100 }).lifecycle, "successful");
});

test("platform fee is deterministic", () => {
  assert.deepEqual(calculateSettlement(1_000_000, 5), { gross: 1_000_000, fee: 50_000, net: 950_000 });
});

test("campaign cannot accept payment after end", () => {
  assert.equal(canAcceptCampaignPayment({ lifecycleStatus: "active", paymentEnabled: true, endAt: new Date(0), now: new Date(1) }).ok, false);
});

test("privacy defaults to anonymous and only physical rewards need shipping", () => {
  assert.equal(normalizePrivacyMode("unknown"), "anonymous");
  assert.equal(rewardNeedsShipping("physical"), true);
  assert.equal(rewardNeedsShipping("digital"), false);
});
