import assert from "node:assert/strict";
import test from "node:test";
import { BillingCycle } from "@prisma/client";
import {
  addBillingPeriod,
  addGiftDuration,
  getPlanLimits,
  getRawagRevenueConfig,
  isPeriodEffective,
  isRawagPlusSaleAllowed,
  resolveSignupGiftEligibility,
} from "./plus-contract";

test("plan limits keep the launch defaults in one typed contract", () => {
  assert.equal(getPlanLimits("free").analyticsHistoryDays, 30);
  assert.equal(getPlanLimits("pro").analyticsHistoryDays, 365);
  assert.equal(getPlanLimits("free").workspaceStorageBytes, 500 * 1024 * 1024);
  assert.equal(getPlanLimits("pro").workspaceStorageBytes, 2 * 1024 * 1024 * 1024);
});

test("commercial plus sales are disabled until explicitly enabled and monthly-only", () => {
  assert.equal(isRawagPlusSaleAllowed({
    planKey: "pro",
    billingCycle: BillingCycle.monthly,
    env: {},
  }), false);

  assert.equal(isRawagPlusSaleAllowed({
    planKey: "pro",
    billingCycle: BillingCycle.yearly,
    env: { RAWAG_PLUS_SALES_ENABLED: "true" },
  }), false);

  assert.equal(isRawagPlusSaleAllowed({
    planKey: "pro",
    billingCycle: BillingCycle.monthly,
    env: { RAWAG_PLUS_SALES_ENABLED: "true" },
  }), true);
});

test("gift campaign cannot become active with missing or invalid dates", () => {
  const invalid = getRawagRevenueConfig({
    RAWAG_PLUS_GIFT_ENABLED: "true",
    RAWAG_PLUS_GIFT_CAMPAIGN_KEY: "launch",
    RAWAG_PLUS_GIFT_CAMPAIGN_START: "not-a-date",
    RAWAG_PLUS_GIFT_CAMPAIGN_END: "2026-12-01T00:00:00Z",
  });
  assert.equal(invalid.giftCampaign.enabled, false);
  assert.equal(invalid.giftCampaign.valid, false);

  const valid = getRawagRevenueConfig({
    RAWAG_PLUS_GIFT_ENABLED: "true",
    RAWAG_PLUS_GIFT_CAMPAIGN_KEY: "launch",
    RAWAG_PLUS_GIFT_CAMPAIGN_START: "2026-10-01T00:00:00Z",
    RAWAG_PLUS_GIFT_CAMPAIGN_END: "2026-12-30T00:00:00Z",
  });
  assert.equal(valid.giftCampaign.enabled, true);
  assert.equal(valid.giftCampaign.giftDays, 30);
});

test("effective period requires start <= now < end", () => {
  const now = new Date("2026-09-30T12:00:00Z");
  assert.equal(isPeriodEffective({
    currentPeriodStart: new Date("2026-09-01T00:00:00Z"),
    currentPeriodEnd: new Date("2026-10-01T00:00:00Z"),
  }, now), true);
  assert.equal(isPeriodEffective({
    currentPeriodStart: new Date("2026-10-01T00:00:00Z"),
    currentPeriodEnd: new Date("2026-11-01T00:00:00Z"),
  }, now), false);
});

test("monthly billing clamps end-of-month instead of rolling into the following month", () => {
  assert.equal(
    addBillingPeriod(new Date("2027-01-31T10:20:30.000Z"), BillingCycle.monthly).toISOString(),
    "2027-02-28T10:20:30.000Z",
  );
  assert.equal(
    addBillingPeriod(new Date("2028-01-31T10:20:30.000Z"), BillingCycle.monthly).toISOString(),
    "2028-02-29T10:20:30.000Z",
  );
  assert.equal(
    addBillingPeriod(new Date("2028-02-29T10:20:30.000Z"), BillingCycle.yearly).toISOString(),
    "2029-02-28T10:20:30.000Z",
  );
});


test("signup gift uses an inclusive start and exclusive campaign end", () => {
  const config = getRawagRevenueConfig({
    RAWAG_PLUS_GIFT_ENABLED: "true",
    RAWAG_PLUS_GIFT_CAMPAIGN_KEY: "launch",
    RAWAG_PLUS_GIFT_CAMPAIGN_START: "2026-10-01T00:00:00Z",
    RAWAG_PLUS_GIFT_CAMPAIGN_END: "2026-12-30T00:00:00Z",
  }).giftCampaign;

  assert.equal(resolveSignupGiftEligibility({
    userCreatedAt: new Date("2026-10-01T00:00:00Z"),
    firstVerifiedAt: new Date("2026-10-01T00:00:00Z"),
    config,
  }).eligible, true);

  assert.equal(resolveSignupGiftEligibility({
    userCreatedAt: new Date("2026-12-30T00:00:00Z"),
    firstVerifiedAt: new Date("2026-12-30T00:00:00Z"),
    config,
  }).eligible, false);
});

test("legacy account verification during campaign is not auto-enrolled", () => {
  const config = getRawagRevenueConfig({
    RAWAG_PLUS_GIFT_ENABLED: "true",
    RAWAG_PLUS_GIFT_CAMPAIGN_KEY: "launch",
    RAWAG_PLUS_GIFT_CAMPAIGN_START: "2026-10-01T00:00:00Z",
    RAWAG_PLUS_GIFT_CAMPAIGN_END: "2026-12-30T00:00:00Z",
  }).giftCampaign;

  assert.equal(resolveSignupGiftEligibility({
    userCreatedAt: new Date("2026-09-30T23:59:59Z"),
    firstVerifiedAt: new Date("2026-10-01T00:00:01Z"),
    config,
  }).eligible, false);
});

test("gift duration is exactly 30 x 24 hours from qualification", () => {
  const start = new Date("2026-12-29T23:00:00Z");
  assert.equal(
    addGiftDuration(start, 30).getTime() - start.getTime(),
    30 * 24 * 60 * 60 * 1000,
  );
});

test("tier-specific growth/peak/discover limits no longer fall back to free or legacy pro", () => {
  assert.equal(getPlanLimits("discover").managingMembers, 1);
  assert.equal(getPlanLimits("discover").analyticsHistoryDays, 30);
  assert.equal(getPlanLimits("growth").managingMembers, 3);
  assert.equal(getPlanLimits("growth").workspaceStorageBytes, 1024 * 1024 * 1024);
  assert.equal(getPlanLimits("peak").managingMembers, 5);
  assert.equal(getPlanLimits("peak").analyticsHistoryDays, 365);
  assert.equal(getPlanLimits("peak").workspaceStorageBytes, 2048 * 1024 * 1024);
  assert.equal(getPlanLimits("unknown").managingMembers, getPlanLimits("free").managingMembers);
});
