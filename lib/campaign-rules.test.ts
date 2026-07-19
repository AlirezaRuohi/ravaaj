import assert from "node:assert/strict";
import test from "node:test";
import { validateCampaignFinancialTerms } from "./campaign-rules";

test("open support and reward amounts are separate and payment-bounded", () => {
  const valid = validateCampaignFinancialTerms({
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 1_000_000,
    allowOpenSupport: true,
    openSupportMinAmount: 20_000,
    rewards: [{ title: "هدیه", amount: 100_000, kind: "digital", deliveryEstimate: "دو هفته پس از پایان" }],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.openSupportMinAmount, 20_000);
  assert.equal(valid.rewards[0]?.amount, 100_000);
});

test("campaign type constrains reward kinds", () => {
  const result = validateCampaignFinancialTerms({
    campaignType: "pre-access",
    fundingModel: "all-or-nothing",
    targetAmount: 1_000_000,
    allowOpenSupport: false,
    openSupportMinAmount: 0,
    rewards: [{ title: "کالای فیزیکی", amount: 100_000, kind: "physical", deliveryEstimate: "یک ماه" }],
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /سازگار نیست/);
});

test("all-or-nothing detects unreachable capacity", () => {
  const result = validateCampaignFinancialTerms({
    campaignType: "reward",
    fundingModel: "all-or-nothing",
    targetAmount: 2_000_000,
    allowOpenSupport: false,
    openSupportMinAmount: 0,
    rewards: [{ title: "سطح محدود", amount: 100_000, kind: "digital", deliveryEstimate: "دو هفته", limit: 10 }],
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /ظرفیت/);
});

test("funding step can validate before reward tiers are entered", () => {
  const result = validateCampaignFinancialTerms({
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 1_000_000,
    allowOpenSupport: false,
    openSupportMinAmount: 0,
    rewards: [],
    requireRewards: false,
  });
  assert.equal(result.ok, true);
});

test("physical delivery rules persist shipping, pickup and per-user limits", () => {
  const shipping = validateCampaignFinancialTerms({
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 2_000_000,
    allowOpenSupport: false,
    openSupportMinAmount: 0,
    rewards: [{
      title: "بسته فیزیکی",
      amount: 200_000,
      kind: "physical",
      deliveryEstimate: "یک ماه پس از پایان",
      deliveryMethod: "shipping",
      shippingCost: 30_000,
      limit: 10,
      perUserLimit: 2,
    }],
  });
  assert.equal(shipping.ok, true);
  assert.equal(shipping.rewards[0]?.shippingCost, 30_000);
  assert.equal(shipping.rewards[0]?.perUserLimit, 2);
  assert.equal(shipping.rewards[0]?.addressRequired, true);

  const pickup = validateCampaignFinancialTerms({
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 2_000_000,
    allowOpenSupport: false,
    openSupportMinAmount: 0,
    rewards: [{ title: "تحویل حضوری", amount: 200_000, kind: "physical", deliveryEstimate: "دو هفته", deliveryMethod: "pickup" }],
  });
  assert.equal(pickup.ok, false);
  assert.match(pickup.errors.join(" "), /تحویل حضوری/);
});
