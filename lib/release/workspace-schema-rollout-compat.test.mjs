import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const productsSource = readFileSync(new URL("../data/products.ts", import.meta.url), "utf8");
const needsSource = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const campaignsSource = readFileSync(new URL("../data/campaigns.ts", import.meta.url), "utf8");
const adminProductsSource = readFileSync(new URL("../admin/product-management.ts", import.meta.url), "utf8");
const adminContentSource = readFileSync(new URL("../admin/content-management.ts", import.meta.url), "utf8");
const myProductsSource = readFileSync(new URL("../../app/api/me/products/route.ts", import.meta.url), "utf8");
const myNeedsSource = readFileSync(new URL("../../app/api/me/needs/route.ts", import.meta.url), "utf8");
const myCampaignsRouteSource = readFileSync(new URL("../../app/api/me/campaigns/route.ts", import.meta.url), "utf8");
const myCampaignsSource = readFileSync(new URL("../data/my-campaigns.ts", import.meta.url), "utf8");
const doctorSource = readFileSync(new URL("../../scripts/database-doctor.ts", import.meta.url), "utf8");
const repairMigration = readFileSync(
  new URL("../../prisma/migrations/20260819224500_repair_workspace_revenue_runtime_contract/migration.sql", import.meta.url),
  "utf8",
);

test("public discovery keeps legacy-schema fallbacks during workspace rollout", () => {
  assert.match(productsSource, /findPublicProductDetailRow/);
  assert.match(productsSource, /legacyPublicProductDetailSelect/);
  assert.match(productsSource, /isDatabaseSchemaDriftError/);
  assert.match(productsSource, /Promise\.allSettled/);

  assert.match(needsSource, /findPublicNeedDetailRow/);
  assert.match(needsSource, /legacyPublicNeedDetailSelect/);
  assert.match(needsSource, /isDatabaseSchemaDriftError/);
  assert.match(needsSource, /listNeedsWithSchemaCompatibility/);

  assert.match(campaignsSource, /findPublicCampaignBySlugCompat/);
  assert.match(campaignsSource, /legacyPublicCampaignSelect/);
  assert.match(campaignsSource, /isDatabaseSchemaDriftError/);
});

test("admin product need idea and campaign reads avoid implicit new scalar selection", () => {
  assert.match(adminProductsSource, /const adminProductSelect = \{/);
  assert.match(adminProductsSource, /select: adminProductSelect/);
  assert.doesNotMatch(adminProductsSource, /const adminProductInclude =/);

  assert.match(adminContentSource, /const adminNeedSelect = \{/);
  assert.match(adminContentSource, /const adminCampaignSelect = \{/);
  assert.match(adminContentSource, /select: adminNeedSelect/);
  assert.match(adminContentSource, /select: adminCampaignSelect/);
  assert.doesNotMatch(adminContentSource, /const adminNeedInclude =/);
  assert.doesNotMatch(adminContentSource, /const adminCampaignInclude =/);
});


test("personal dashboard content falls back to legacy ownership while workspace schema catches up", () => {
  assert.match(myProductsSource, /legacyMyProductSelect/);
  assert.match(myProductsSource, /workspace schema unavailable; using legacy creator ownership/);
  assert.match(myProductsSource, /where: \{ creatorId: userId, status: \{ not: ReviewStatus\.removed \}, \.\.\.\(selectedSlug \? \{ slug: selectedSlug \} : \{\}\) \}/);

  assert.match(myNeedsSource, /dbListNeedsForOwner/);
  assert.match(myNeedsSource, /workspace schema unavailable; using legacy author ownership/);

  assert.match(myCampaignsRouteSource, /isDatabaseSchemaDriftError/);
  assert.match(myCampaignsSource, /creatorCampaignDashboardSelect/);
  assert.match(myCampaignsSource, /workspace schema unavailable; using legacy creator ownership/);
});

test("repair migration restores every workspace ownership column used by runtime", () => {
  for (const statement of [
    'ALTER TABLE "creators" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT',
    'ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT',
    'ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT',
    'ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT',
    'ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT',
    'ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT',
    'ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT',
    'ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "platformFeeBps" INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "billingWorkspaceId" TEXT',
    'ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT',
    'ALTER TABLE "campaign_settlements" ADD COLUMN IF NOT EXISTS "payoutAccountId" TEXT',
  ]) {
    assert.ok(repairMigration.includes(statement), `missing repair statement: ${statement}`);
  }

  assert.match(repairMigration, /WHERE "ownerWorkspaceId" IS NULL/);
  assert.match(repairMigration, /WHERE "workspaceId" IS NULL/);
  assert.match(repairMigration, /ON CONFLICT \("workspaceId", "userId"\) DO NOTHING/);
});

test("database doctor checks enum and semantic architecture drift after migration", () => {
  assert.match(doctorSource, /REQUIRED_ENUM_VALUES/);
  assert.match(doctorSource, /missingEnumValues/);
  assert.match(doctorSource, /usersWithoutPersonalWorkspace/);
  assert.match(doctorSource, /productsWithoutWorkspace/);
  assert.match(doctorSource, /needsWithoutWorkspace/);
  assert.match(doctorSource, /campaignsWithoutWorkspace/);
  assert.match(doctorSource, /campaignsWithLegacyFeeOnly/);
});
