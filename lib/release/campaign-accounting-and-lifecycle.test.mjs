import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("campaign goal progress excludes shipping while settlement reimburses it", async () => {
  const lifecycle = await read("lib/data/campaign-lifecycle.ts");
  const reconciliation = await read("lib/payments/reconciliation.ts");
  const schema = await read("prisma/schema.prisma");
  assert.match(lifecycle, /campaignPaymentContributionAmount/);
  assert.match(reconciliation, /shippingAmount/);
  assert.match(reconciliation, /const payoutAmount = Math\.max\(0, gross - fee \+ shippingAmount\)/);
  assert.match(schema, /shippingAmount\s+Int/);
  assert.match(schema, /payoutAmount\s+Int/);
});

test("admin publish and pause use full campaign lifecycle actions", async () => {
  const store = await read("lib/admin/store.ts");
  assert.match(store, /publishCampaignLifecycle/);
  assert.match(store, /pauseCampaignLifecycle/);
  assert.match(store, /resumeCampaignLifecycle/);
  assert.match(store, /current\.lifecycleStatus === "paused"\s*\? await prisma\.\$transaction/);
  assert.doesNotMatch(store, /prisma\.\$transaction\(\s*\(tx\) => current\.lifecycleStatus === "paused"/);
  assert.match(store, /verify_settlement/);
  assert.match(store, /reject_settlement/);
});

test("campaign publication preserves payment preference and delivery lead", async () => {
  const publication = await read("lib/campaign-publication.ts");
  const campaigns = await read("lib/data/campaigns.ts");
  assert.match(publication, /enablePaymentsOnPublish/);
  assert.match(publication, /deliveryLeadDays/);
  assert.match(campaigns, /campaignPlatformFeePercent/);
});

test("admin financial terms are locked after the first successful payment", async () => {
  const adminContent = await read("lib/admin/content-management.ts");
  assert.match(adminContent, /stats\.paymentCount > 0/);
  assert.match(adminContent, /پس از اولین پرداخت موفق/);
});

test("settlements are read from normalized campaign settlement rows", async () => {
  const query = await read("lib/admin/core-entity-query.ts");
  assert.match(query, /campaignSettlement\.findMany/);
  assert.match(query, /shippingAmount/);
  assert.match(query, /payoutAmount/);
  assert.match(query, /paidAmount/);
  assert.match(query, /recoveryAmount/);
  assert.match(query, /destinationIban/);
  assert.match(query, /maskedShaba/);
});

test("the account keeps one user-owned delivery address", async () => {
  const addressRoute = await read("app/api/me/addresses/route.ts");
  const migration = await read("prisma/migrations/20260719123000_campaign_shipping_settlement_totals/migration.sql");
  const logicMigration = await read("prisma/migrations/20260719190000_campaign_resume_payout_snapshots/migration.sql");
  const singleAddressMigration = await read("prisma/migrations/20260804193000_single_user_address/migration.sql");
  const schema = await read("prisma/schema.prisma");
  assert.match(addressRoute, /where: \{ id, userId \}/);
  assert.match(addressRoute, /user-addresses:/);
  assert.match(addressRoute, /MAX_SAVED_ADDRESSES = 1/);
  assert.match(addressRoute, /deleteMany\(\{ where: \{ userId, NOT: \{ id \} \} \}\)/);
  assert.match(migration, /user_addresses_one_default_per_user/);
  assert.match(migration, /user_addresses_unique_location/);
  assert.match(logicMigration, /user_addresses_unique_recipient_location/);
  assert.match(singleAddressMigration, /user_addresses_one_per_user/);
  assert.match(schema, /userId\s+String\s+@unique\(map: "user_addresses_one_per_user"\)/);
  assert.match(addressRoute, /recipientName\?: string/);
});

test("campaign form fetches the configured platform fee without a server settings import", async () => {
  const form = await read("components/creator/CampaignSubmitForm.tsx");
  const constants = await read("lib/campaign-platform-constants.ts");
  assert.match(form, /useDashboardResource.*campaign-platform.*step >= 2/);
  assert.doesNotMatch(form, /campaign-platform-settings/);
  assert.match(constants, /DEFAULT_CAMPAIGN_FEE_PERCENT/);
  assert.match(form, /\/api\/campaign-platform/);
});

test("campaign progress, ranking and creator dashboards all exclude shipping", async () => {
  const campaigns = await read("lib/data/campaigns.ts");
  const ranking = await read("lib/data/ranking.ts");
  const creatorApi = await read("app/api/me/campaigns/route.ts");
  const creatorData = await read("lib/data/my-campaigns.ts");
  const adminContent = await read("lib/admin/content-management.ts");
  assert.match(campaigns, /campaignPaymentContributionAmount/);
  assert.match(campaigns, /LEFT JOIN "campaign_orders" co/);
  assert.match(ranking, /campaignPaymentContributionAmount/);
  assert.match(creatorApi, /getCreatorCampaignDashboardItems\(userId,\s*\{[\s\S]*workspaceId:/);
  assert.match(creatorApi, /WorkspaceType\.personal/);
  assert.match(creatorData, /campaignPaymentContributionAmount/);
  assert.match(adminContent, /campaignPaymentContributionAmount/);
});

test("admin campaign editor keeps settlement details separate from campaign financial terms", async () => {
  const editor = await read("app/admin/_components/ContentAdminClient.tsx");
  assert.match(editor, /allowOpenSupport/);
  assert.match(editor, /openSupportMinAmount/);
  assert.match(editor, /DEFAULT_CAMPAIGN_FEE_PERCENT/);
  assert.doesNotMatch(editor, /draft\.bankAccountIban/);
  assert.doesNotMatch(editor, /value=\{draft\.minPledge\}/);
});


test("resume, payout recovery and fulfillment snapshots are explicit", async () => {
  const publication = await read("lib/campaign-publication.ts");
  const lifecycle = await read("lib/data/campaign-lifecycle.ts");
  const reconciliation = await read("lib/payments/reconciliation.ts");
  const payments = await read("app/api/payments/route.ts");
  const trackingRoute = await read("app/api/me/campaign-tracking/route.ts");
  const trackingData = await read("lib/data/campaign-tracking.ts");
  const sensitiveActions = await read("lib/admin/campaign-sensitive-actions.ts");
  const schema = await read("prisma/schema.prisma");
  assert.match(publication, /resumeCampaignLifecycle/);
  assert.match(publication, /pauseRemainingDurationMs/);
  assert.match(publication, /wasSettlementBlocked/);
  assert.match(publication, /\["active", "stop_requested"\]\.includes\(campaign\.lifecycleStatus\)/);
  assert.match(lifecycle, /publishedAt: now/);
  assert.match(reconciliation, /recovery_due/);
  assert.match(reconciliation, /paidAmount/);
  assert.match(payments, /no_fulfillment_required/);
  assert.match(payments, /rewardDeliveryDaysAfterEnd/);
  assert.match(trackingRoute, /getUserTrackedCampaigns\(userId\)/);
  assert.match(trackingData, /no_fulfillment_required/);
  assert.match(trackingData, /campaignPaymentContributionAmount/);
  assert.match(sensitiveActions, /delete nextMetadata\.paymentBlockedBySettlement/);
  assert.match(schema, /destinationAccountHolder/);
});
