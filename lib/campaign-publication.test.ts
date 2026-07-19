import test from "node:test";
import assert from "node:assert/strict";
import {
  campaignDeliveryDateForPublication,
  campaignDeliveryLeadDays,
  campaignInitialFundStatus,
  campaignPaymentsOnPublishEnabled,
} from "./campaign-publication";

test("all-or-nothing funds are held while keep-what-you-raise collects", () => {
  assert.equal(campaignInitialFundStatus("all-or-nothing"), "held");
  assert.equal(campaignInitialFundStatus("keep-what-you-raise"), "collecting");
});

test("scheduled publication respects explicit payment preference", () => {
  assert.equal(campaignPaymentsOnPublishEnabled({}), true);
  assert.equal(campaignPaymentsOnPublishEnabled({ enablePaymentsOnPublish: false }), false);
});

test("delivery dates move with the real publication end date", () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const originalEndAt = new Date("2026-01-31T00:00:00.000Z");
  const originalDelivery = new Date("2026-02-10T00:00:00.000Z");
  const leadDays = campaignDeliveryLeadDays(originalDelivery, originalEndAt);
  assert.equal(leadDays, 10);

  const publishedEndAt = new Date("2026-02-20T00:00:00.000Z");
  const next = campaignDeliveryDateForPublication({
    deliveryDate: originalDelivery,
    metadata: { deliveryLeadDays: leadDays },
    createdAt,
    publishedEndAt,
    durationDays: 30,
  });
  assert.equal(next?.toISOString(), "2026-03-02T00:00:00.000Z");
});
