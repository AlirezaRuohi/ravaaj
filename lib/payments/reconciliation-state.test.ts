import assert from "node:assert/strict";
import test from "node:test";
import { campaignSettlementState } from "./reconciliation";

test("an ended campaign with no collected or refunded money stays closed, not eligible", () => {
  assert.equal(campaignSettlementState({
    lifecycleStatus: "ended",
    fundingModel: "keep-what-you-raise",
    gross: 0,
    refundedAmount: 0,
    payoutAmount: 0,
    paidAmount: 0,
  }), "pending");
});

test("terminal campaigns distinguish refunded, eligible and already settled money", () => {
  assert.equal(campaignSettlementState({
    lifecycleStatus: "failed",
    fundingModel: "all-or-nothing",
    gross: 0,
    refundedAmount: 100,
    payoutAmount: 0,
    paidAmount: 0,
  }), "refunded");
  assert.equal(campaignSettlementState({
    lifecycleStatus: "successful",
    fundingModel: "keep-what-you-raise",
    gross: 100,
    refundedAmount: 0,
    payoutAmount: 100,
    paidAmount: 0,
  }), "eligible");
  assert.equal(campaignSettlementState({
    lifecycleStatus: "successful",
    fundingModel: "keep-what-you-raise",
    gross: 100,
    refundedAmount: 0,
    payoutAmount: 100,
    paidAmount: 0,
    existingStatus: "settled",
  }), "settled");
});

test("reconciliation preserves in-flight and terminal settlement states", () => {
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 100, refundedAmount: 0, payoutAmount: 100, paidAmount: 0, existingStatus: "processing" }), "processing");
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 100, refundedAmount: 0, payoutAmount: 100, paidAmount: 0, existingStatus: "settled" }), "settled");
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 100, refundedAmount: 0, payoutAmount: 100, paidAmount: 0, existingStatus: "rejected" }), "rejected");
});

test("a refund after payout moves an unpaid settlement into refunding", () => {
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 75, refundedAmount: 25, payoutAmount: 75, paidAmount: 0, existingStatus: "settled" }), "refunding");
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 75, refundedAmount: 25, payoutAmount: 75, paidAmount: 0, existingStatus: "processing" }), "refunding");
});

test("a refund after a completed payout records creator recovery debt", () => {
  assert.equal(campaignSettlementState({ lifecycleStatus: "ended", fundingModel: "keep-what-you-raise", gross: 75, refundedAmount: 25, payoutAmount: 75, paidAmount: 100, existingStatus: "settled" }), "recovery_due");
});
