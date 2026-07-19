import assert from "node:assert/strict";
import test from "node:test";
import {
  CAMPAIGN_CURRENCY,
  PUBLIC_CAMPAIGN_LIFECYCLES,
  calculateSettlement,
  campaignLifecycleLabel,
  canAcceptCampaignPayment,
  canTransitionFulfillment,
  closeCampaign,
  formatCampaignMoney,
  isPublicCampaignLifecycle,
  normalizePrivacyMode,
  rewardNeedsShipping,
} from "./campaign-finance";
import { creatorSettlementAccount, isCreatorSettlementVerified } from "./campaign-settlement";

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

test("campaign cannot accept payment after end or outside active lifecycle", () => {
  assert.equal(canAcceptCampaignPayment({ lifecycleStatus: "active", paymentEnabled: true, endAt: new Date(0), now: new Date(1) }).ok, false);
  assert.equal(canAcceptCampaignPayment({ lifecycleStatus: "paused", paymentEnabled: true, endAt: new Date(10), now: new Date(1) }).ok, false);
});

test("privacy defaults to anonymous and only physical rewards need shipping", () => {
  assert.equal(normalizePrivacyMode("unknown"), "anonymous");
  assert.equal(rewardNeedsShipping("physical"), true);
  assert.equal(rewardNeedsShipping("digital"), false);
});

test("public lifecycle includes stopped and failed campaigns but not drafts", () => {
  assert.equal(isPublicCampaignLifecycle("failed"), true);
  assert.equal(isPublicCampaignLifecycle("paused"), true);
  assert.equal(isPublicCampaignLifecycle("draft"), false);
  assert.equal(PUBLIC_CAMPAIGN_LIFECYCLES.includes("ended"), true);
  assert.equal(campaignLifecycleLabel("failed"), "ناموفق");
});

test("campaign money is consistently labeled as toman", () => {
  assert.equal(CAMPAIGN_CURRENCY, "IRT");
  assert.match(formatCampaignMoney(125_000), /تومان/);
});


test("fulfillment state machine rejects resurrection and wrong reward flows", () => {
  assert.equal(canTransitionFulfillment({ from: "canceled", to: "shipped", rewardKind: "physical", paymentStatus: "success" }).ok, false);
  assert.equal(canTransitionFulfillment({ from: "pending_preparation", to: "digital_ready", rewardKind: "physical", paymentStatus: "success" }).ok, false);
  assert.equal(canTransitionFulfillment({ from: "pending_preparation", to: "ready_to_ship", rewardKind: "physical", paymentStatus: "failed" }).ok, false);
});

test("fulfillment state machine permits only the next valid step", () => {
  assert.deepEqual(canTransitionFulfillment({ from: "pending_preparation", to: "ready_to_ship", rewardKind: "physical", paymentStatus: "success" }), { ok: true, idempotent: false });
  assert.deepEqual(canTransitionFulfillment({ from: "shipped", to: "shipped", rewardKind: "physical", paymentStatus: "success" }), { ok: true, idempotent: true });
});


test("campaign settlement verification requires both verified status and a valid Iranian IBAN", () => {
  const iban = "IR820540102680020817909002";
  assert.deepEqual(creatorSettlementAccount({ settlementIban: iban, settlementIbanStatus: "verified" }), {
    iban,
    status: "verified",
    verified: true,
  });
  assert.equal(isCreatorSettlementVerified({ settlementIban: iban, settlementIbanStatus: "pending" }), false);
  assert.equal(isCreatorSettlementVerified({ settlementIban: "IR000000000000000000000000", settlementIbanStatus: "verified" }), false);
  assert.equal(isCreatorSettlementVerified(null), false);
});

test("pickup and donation fulfillment use their own terminal states", () => {
  assert.deepEqual(canTransitionFulfillment({ from: "pending_preparation", to: "ready_for_pickup", rewardKind: "physical", requiresShipping: false, paymentStatus: "success" }), { ok: true, idempotent: false });
  assert.equal(canTransitionFulfillment({ from: "pending_preparation", to: "ready_to_ship", rewardKind: "physical", requiresShipping: false, paymentStatus: "success" }).ok, false);
  assert.deepEqual(canTransitionFulfillment({ from: "pending_preparation", to: "no_fulfillment_required", rewardKind: "donation", paymentStatus: "success" }), { ok: true, idempotent: false });
});
