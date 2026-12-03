import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isDisposableEmptyCampaignSettlement } from "../admin/campaign-empty-settlement.ts";

const read = (path) => readFileSync(path, "utf8");

test("removed creator campaigns never appear in default or legacy workspace lists", () => {
  const source = read("lib/data/my-campaigns.ts");
  assert.match(source, /status: \{ not: ReviewStatus\.removed \}/);
  assert.match(source, /where: \{ creatorId: userId, status: \{ not: ReviewStatus\.removed \}/);
  assert.match(read("app/api/me/campaigns/route.ts"), /getCreatorCampaignDashboardItems/);
});

test("owner campaign deletion is a single financial-safety-gated archive transaction", () => {
  const source = read("lib/data/campaigns.ts");
  const start = source.indexOf("export async function dbDeleteCampaign(");
  const end = source.indexOf("\nexport type CampaignSupporter", start);
  assert.ok(start >= 0 && end > start);
  const body = source.slice(start, end);
  assert.match(body, /prisma\.\$transaction\(async \(tx\) =>/);
  assert.match(body, /tx\.payment\.count\(/);
  assert.match(body, /tx\.campaignOrder\.count\(/);
  assert.match(body, /tx\.campaignSettlement\.count\(/);
  assert.match(body, /tx\.campaignStopRequest\.count\(/);
  assert.match(body, /if \(payments \|\| orders \|\| settlement \|\| stopRequests\)/);
  assert.match(body, /status: ReviewStatus\.removed/);
  assert.match(body, /lifecycleStatus: "archived"/);
  assert.match(body, /paymentEnabled: false/);
  assert.match(body, /tx\.adminRecord\.create\(/);
  assert.match(body, /entity: "deletionArchive"/);
  assert.match(body, /recordId: "campaigns:" \+ c\.id/);
  assert.match(body, /previousStatus: c\.status/);
  assert.match(body, /previousLifecycleStatus: c\.lifecycleStatus/);
  assert.match(body, /Prisma\.TransactionIsolationLevel\.Serializable/);
  assert.doesNotMatch(body, /\b(?:prisma|tx)\.campaign\.delete\(/);
  assert.doesNotMatch(body, /\b(?:prisma|tx)\.payment\.delete/);
});

test("archived items cannot leak into admin campaign and need or creator product listings", () => {
  const admin = read("lib/admin/content-management.ts");
  const startCampaign = admin.indexOf("export async function listAdminCampaigns");
  const endCampaign = admin.indexOf("export async function getAdminCampaign(", startCampaign);
  assert.match(admin.slice(startCampaign, endCampaign), /status: \{ not: ReviewStatus\.removed \}/);
  const startNeed = admin.indexOf("export async function listAdminNeeds");
  const endNeed = admin.indexOf("export async function getAdminNeed(", startNeed);
  assert.match(admin.slice(startNeed, endNeed > startNeed ? endNeed : undefined), /status: \{ not: ReviewStatus\.removed \}/);
  const products = read("app/api/me/products/route.ts");
  assert.match(products, /where: \{ status: \{ not: ReviewStatus\.removed \}, OR: \[/);
  assert.match(products, /where: \{ creatorId: userId, status: \{ not: ReviewStatus\.removed \}, \.\.\.\(selectedSlug \? \{ slug: selectedSlug \} : \{\}\) \}/);
});

test("campaign purge preserves financial and support history but classifies disposable content separately", () => {
  const inspection = read("lib/admin/deletion-archive-inspection.ts");
  const purger = read("lib/admin/deletion-archive-extended.ts");
  assert.match(inspection, /addCounts\(blockers, \{ discussions, payments, campaigns, orders, signals \}/);
  assert.match(inspection, /stopRequests: children\._count\.stopRequests/);
  assert.match(inspection, /addCounts\(automatic, \{/);
  assert.match(inspection, /return inspection\(blockers, automatic\);/);
  assert.match(purger, /const hasCampaignChildren = Boolean\(campaignChildren\?\.settlement/);
  assert.match(purger, /Boolean\(campaignChildren\?\._count\.stopRequests\)/);
  assert.match(inspection, /isDisposableEmptyCampaignSettlement\(children\.settlement\)/);
  assert.match(purger, /isDisposableEmptyCampaignSettlement\(settlement\)/);
  assert.match(purger, /tx\.campaignSettlement\.delete\(/);
  assert.match(purger, /if \(discussions \|\| payments \|\| campaigns \|\| orders \|\| signals \|\| monetary \|\| hasCampaignChildren\)/);
});

const zeroPendingSettlement = {
  id: "empty", campaignId: "archived-campaign", status: "pending",
  grossAmount: 0, feeAmount: 0, netAmount: 0, shippingAmount: 0, payoutAmount: 0,
  refundedAmount: 0, refundedShippingAmount: 0, paidAmount: 0, recoveryAmount: 0,
  payoutAccountId: null, destinationIban: null, destinationAccountHolder: null,
  payoutReference: null, paidByAdminId: null, eligibleAt: null, processedAt: null,
  settledAt: null, metadata: null,
};

test("zero-value unused campaign settlement may be purged only without financial activity", () => {
  assert.equal(isDisposableEmptyCampaignSettlement(zeroPendingSettlement), true);
  for (const override of [
    { status: "settled" }, { grossAmount: 1 }, { paidAmount: 1 },
    { refundedAmount: 1 }, { recoveryAmount: 1 }, { payoutReference: "ref" },
    { payoutAccountId: "acct" }, { processedAt: new Date() },
    { metadata: { paymentsRecorded: true } },
  ]) {
    assert.equal(isDisposableEmptyCampaignSettlement({ ...zeroPendingSettlement, ...override }), false, JSON.stringify(override));
  }
});
