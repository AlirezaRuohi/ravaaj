import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");

test("campaign links to need and product through real relations", () => {
  assert.match(schema, /product\s+Product\?\s+@relation\(fields: \[productId\]/);
  assert.match(schema, /need\s+Need\?\s+@relation\(fields: \[needId\]/);
  assert.match(schema, /@@index\(\[productId\]\)/);
  assert.match(schema, /@@index\(\[needId\]\)/);
});

test("payment retries are protected by a unique idempotency key", () => {
  assert.match(schema, /idempotencyKey\s+String\?\s+@unique/);
});

test("reward capacity and per-payment fulfillment are normalized", () => {
  assert.match(schema, /model CampaignReward[\s\S]*capacity\s+Int\?/);
  assert.match(schema, /model CampaignOrder[\s\S]*paymentId\s+String\s+@unique/);
  assert.match(schema, /fulfillmentStatus\s+String/);
  assert.match(schema, /trackingCode\s+String\?/);
  assert.match(schema, /fulfillmentNote\s+String\?/);
});

test("campaign stop, refund and settlement have explicit records", () => {
  assert.match(schema, /model CampaignStopRequest/);
  assert.match(schema, /model CampaignSettlement/);
  assert.match(schema, /refundedAt\s+DateTime\?/);
});

test("supporter privacy is stored per order", () => {
  assert.match(schema, /privacyMode\s+String/);
  assert.match(schema, /hideAmount\s+Boolean/);
  assert.match(schema, /publicDisplayName\s+String\?/);
});

test("campaign media is normalized and payment currency defaults to toman", () => {
  assert.match(schema, /model CampaignMedia[\s\S]*campaignId\s+String/);
  assert.match(schema, /mediaItems\s+CampaignMedia\[\]/);
  assert.match(schema, /currency\s+String\s+@default\("IRT"\)/);
});

test("profile and campaign orders persist structured shipping addresses", () => {
  assert.match(schema, /model User[\s\S]*address\s+String\?/);
  assert.match(schema, /model User[\s\S]*postalCode\s+String\?/);
  assert.match(schema, /model CampaignOrder[\s\S]*shippingProvince\s+String\?/);
  assert.match(schema, /model CampaignOrder[\s\S]*shippingCity\s+String\?/);
  assert.match(schema, /model CampaignOrder[\s\S]*shippingAddress\s+String\?/);
  assert.match(schema, /model CampaignOrder[\s\S]*postalCode\s+String\?/);
});
