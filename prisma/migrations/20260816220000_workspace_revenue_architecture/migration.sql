-- Ravaj product architecture V2
-- Human identities remain in users; commercial/public ownership moves to workspaces.
-- Legacy owner columns are intentionally retained during the migration window.

-- ── Enums ────────────────────────────────────────────────────────────────────
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'promotion_purchase';
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'subscription_payment';
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'b2b_purchase';

DO $$ BEGIN
  CREATE TYPE "WorkspaceType" AS ENUM ('personal', 'organization');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "WorkspaceStatus" AS ENUM ('active', 'suspended', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "WorkspaceMemberRole" AS ENUM ('owner', 'admin', 'content', 'finance');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "OrganizationType" AS ENUM ('startup', 'company', 'brand', 'team', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "VerificationStatus" AS ENUM ('unverified', 'pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "PromotionStatus" AS ENUM ('draft', 'pending_payment', 'scheduled', 'active', 'completed', 'canceled', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "SubscriptionStatus" AS ENUM ('trialing', 'active', 'past_due', 'canceled', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "BillingCycle" AS ENUM ('monthly', 'yearly');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── Workspace identity ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" TEXT NOT NULL,
  "type" "WorkspaceType" NOT NULL,
  "displayName" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "avatar" TEXT,
  "bio" TEXT,
  "websiteUrl" TEXT,
  "status" "WorkspaceStatus" NOT NULL DEFAULT 'active',
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "workspaces_slug_key" ON "workspaces"("slug");
CREATE INDEX IF NOT EXISTS "workspaces_type_status_createdAt_idx" ON "workspaces"("type", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "workspaces_createdByUserId_idx" ON "workspaces"("createdByUserId");
ALTER TABLE "workspaces" DROP CONSTRAINT IF EXISTS "workspaces_createdByUserId_fkey";
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "workspace_members" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "WorkspaceMemberRole" NOT NULL DEFAULT 'content',
  "status" TEXT NOT NULL DEFAULT 'active',
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_members_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_members_workspaceId_userId_key" ON "workspace_members"("workspaceId", "userId");
CREATE INDEX IF NOT EXISTS "workspace_members_userId_status_idx" ON "workspace_members"("userId", "status");
ALTER TABLE "workspace_members" DROP CONSTRAINT IF EXISTS "workspace_members_workspaceId_fkey";
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workspace_members" DROP CONSTRAINT IF EXISTS "workspace_members_userId_fkey";
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "workspace_invites" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "invitedByUserId" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "role" "WorkspaceMemberRole" NOT NULL DEFAULT 'content',
  "tokenHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_invites_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_invites_tokenHash_key" ON "workspace_invites"("tokenHash");
CREATE INDEX IF NOT EXISTS "workspace_invites_workspaceId_status_createdAt_idx" ON "workspace_invites"("workspaceId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "workspace_invites_email_status_idx" ON "workspace_invites"("email", "status");
CREATE INDEX IF NOT EXISTS "workspace_invites_phone_status_idx" ON "workspace_invites"("phone", "status");
ALTER TABLE "workspace_invites" DROP CONSTRAINT IF EXISTS "workspace_invites_workspaceId_fkey";
ALTER TABLE "workspace_invites" ADD CONSTRAINT "workspace_invites_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workspace_invites" DROP CONSTRAINT IF EXISTS "workspace_invites_invitedByUserId_fkey";
ALTER TABLE "workspace_invites" ADD CONSTRAINT "workspace_invites_invitedByUserId_fkey"
  FOREIGN KEY ("invitedByUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "organization_profiles" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "organizationType" "OrganizationType" NOT NULL,
  "legalStatus" TEXT,
  "legalName" TEXT,
  "registrationNumber" TEXT,
  "nationalId" TEXT,
  "economicCode" TEXT,
  "industry" TEXT,
  "city" TEXT,
  "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'unverified',
  "verifiedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "organization_profiles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "organization_profiles_workspaceId_key" ON "organization_profiles"("workspaceId");
CREATE INDEX IF NOT EXISTS "organization_profiles_organizationType_verificationStatus_idx" ON "organization_profiles"("organizationType", "verificationStatus");
ALTER TABLE "organization_profiles" DROP CONSTRAINT IF EXISTS "organization_profiles_workspaceId_fkey";
ALTER TABLE "organization_profiles" ADD CONSTRAINT "organization_profiles_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "billing_profiles" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "legalName" TEXT,
  "registrationNumber" TEXT,
  "nationalId" TEXT,
  "economicCode" TEXT,
  "billingAddress" TEXT,
  "financeEmail" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "billing_profiles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "billing_profiles_workspaceId_key" ON "billing_profiles"("workspaceId");
ALTER TABLE "billing_profiles" DROP CONSTRAINT IF EXISTS "billing_profiles_workspaceId_fkey";
ALTER TABLE "billing_profiles" ADD CONSTRAINT "billing_profiles_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "payout_accounts" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "holderType" TEXT NOT NULL DEFAULT 'person',
  "holderName" TEXT NOT NULL,
  "iban" TEXT NOT NULL,
  "status" "VerificationStatus" NOT NULL DEFAULT 'unverified',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "verifiedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payout_accounts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "payout_accounts_workspaceId_iban_key" ON "payout_accounts"("workspaceId", "iban");
CREATE INDEX IF NOT EXISTS "payout_accounts_workspaceId_isDefault_idx" ON "payout_accounts"("workspaceId", "isDefault");
CREATE INDEX IF NOT EXISTS "payout_accounts_status_createdAt_idx" ON "payout_accounts"("status", "createdAt");
ALTER TABLE "payout_accounts" DROP CONSTRAINT IF EXISTS "payout_accounts_workspaceId_fkey";
ALTER TABLE "payout_accounts" ADD CONSTRAINT "payout_accounts_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every existing user gets a personal workspace. Deterministic ids make this
-- migration idempotent and keep owner backfills straightforward.
INSERT INTO "workspaces" ("id", "type", "displayName", "slug", "avatar", "bio", "status", "createdByUserId", "createdAt", "updatedAt")
SELECT
  'ws_personal_' || u."id",
  'personal'::"WorkspaceType",
  COALESCE(NULLIF(BTRIM(u."name"), ''), NULLIF(BTRIM(u."username"), ''), NULLIF(BTRIM(u."phone"), ''), NULLIF(BTRIM(u."email"), ''), 'کاربر رواج'),
  'personal-' || u."id",
  u."avatar",
  u."bio",
  'active'::"WorkspaceStatus",
  u."id",
  u."createdAt",
  CURRENT_TIMESTAMP
FROM "users" u
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "workspace_members" ("id", "workspaceId", "userId", "role", "status", "joinedAt", "createdAt", "updatedAt")
SELECT
  'wsm_owner_' || u."id",
  'ws_personal_' || u."id",
  u."id",
  'owner'::"WorkspaceMemberRole",
  'active',
  u."createdAt",
  u."createdAt",
  CURRENT_TIMESTAMP
FROM "users" u
ON CONFLICT ("workspaceId", "userId") DO NOTHING;

-- ── Ownership compatibility columns ─────────────────────────────────────────
ALTER TABLE "creators" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "creators" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "creators_workspaceId_key" ON "creators"("workspaceId");
UPDATE "creators" SET "workspaceId" = 'ws_personal_' || "userId" WHERE "workspaceId" IS NULL AND "userId" IS NOT NULL;
ALTER TABLE "creators" DROP CONSTRAINT IF EXISTS "creators_workspaceId_fkey";
ALTER TABLE "creators" ADD CONSTRAINT "creators_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve already-verified legacy settlement accounts. Without this backfill,
-- moving legacy campaigns to personal workspaces would temporarily block all
-- payments until every creator re-entered the same IBAN.
INSERT INTO "payout_accounts" ("id", "workspaceId", "holderType", "holderName", "iban", "status", "isDefault", "verifiedAt", "metadata", "createdAt", "updatedAt")
SELECT
  'payout_legacy_' || c."id",
  c."workspaceId",
  'person',
  COALESCE(NULLIF(BTRIM(c."metadata"->>'settlementAccountHolderName'), ''), w."displayName"),
  UPPER(REGEXP_REPLACE(c."metadata"->>'settlementIban', '[[:space:]]+', '', 'g')),
  CASE WHEN LOWER(COALESCE(c."metadata"->>'settlementIbanStatus', 'pending')) = 'verified'
    THEN 'verified'::"VerificationStatus" ELSE 'pending'::"VerificationStatus" END,
  true,
  CASE WHEN LOWER(COALESCE(c."metadata"->>'settlementIbanStatus', 'pending')) = 'verified' THEN CURRENT_TIMESTAMP ELSE NULL END,
  jsonb_build_object('migratedFromCreatorMetadata', true),
  COALESCE(c."createdAt", CURRENT_TIMESTAMP),
  CURRENT_TIMESTAMP
FROM "creators" c
JOIN "workspaces" w ON w."id" = c."workspaceId"
WHERE c."workspaceId" IS NOT NULL
  AND UPPER(REGEXP_REPLACE(COALESCE(c."metadata"->>'settlementIban', ''), '[[:space:]]+', '', 'g')) ~ '^IR[0-9]{24}$'
ON CONFLICT ("workspaceId", "iban") DO NOTHING;

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
UPDATE "products"
SET "ownerWorkspaceId" = 'ws_personal_' || "creatorId",
    "createdByUserId" = "creatorId"
WHERE "creatorId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "products_ownerWorkspaceId_status_updatedAt_idx" ON "products"("ownerWorkspaceId", "status", "updatedAt");
CREATE INDEX IF NOT EXISTS "products_createdByUserId_createdAt_idx" ON "products"("createdByUserId", "createdAt");
ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_ownerWorkspaceId_fkey";
ALTER TABLE "products" ADD CONSTRAINT "products_ownerWorkspaceId_fkey"
  FOREIGN KEY ("ownerWorkspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_createdByUserId_fkey";
ALTER TABLE "products" ADD CONSTRAINT "products_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
UPDATE "needs"
SET "ownerWorkspaceId" = 'ws_personal_' || "authorUserId",
    "createdByUserId" = "authorUserId"
WHERE "authorUserId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "needs_ownerWorkspaceId_status_updatedAt_idx" ON "needs"("ownerWorkspaceId", "status", "updatedAt");
CREATE INDEX IF NOT EXISTS "needs_createdByUserId_createdAt_idx" ON "needs"("createdByUserId", "createdAt");
ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_ownerWorkspaceId_fkey";
ALTER TABLE "needs" ADD CONSTRAINT "needs_ownerWorkspaceId_fkey"
  FOREIGN KEY ("ownerWorkspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "needs" DROP CONSTRAINT IF EXISTS "needs_createdByUserId_fkey";
ALTER TABLE "needs" ADD CONSTRAINT "needs_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "platformFeeBps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "feePolicyVersion" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "feeAcceptedAt" TIMESTAMP(3);
UPDATE "campaigns"
SET "ownerWorkspaceId" = 'ws_personal_' || "creatorId",
    "createdByUserId" = "creatorId",
    "platformFeeBps" = ROUND(COALESCE("feePercent", 0) * 100)::INTEGER,
    "feePolicyVersion" = COALESCE("feePolicyVersion", 'legacy-v1')
WHERE "creatorId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "campaigns_ownerWorkspaceId_lifecycleStatus_updatedAt_idx" ON "campaigns"("ownerWorkspaceId", "lifecycleStatus", "updatedAt");
CREATE INDEX IF NOT EXISTS "campaigns_createdByUserId_createdAt_idx" ON "campaigns"("createdByUserId", "createdAt");
ALTER TABLE "campaigns" DROP CONSTRAINT IF EXISTS "campaigns_ownerWorkspaceId_fkey";
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_ownerWorkspaceId_fkey"
  FOREIGN KEY ("ownerWorkspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaigns" DROP CONSTRAINT IF EXISTS "campaigns_createdByUserId_fkey";
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
CREATE INDEX IF NOT EXISTS "media_assets_workspaceId_createdAt_idx" ON "media_assets"("workspaceId", "createdAt");
ALTER TABLE "media_assets" DROP CONSTRAINT IF EXISTS "media_assets_workspaceId_fkey";
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
UPDATE "media_assets" SET "workspaceId" = 'ws_personal_' || "uploaderUserId" WHERE "workspaceId" IS NULL AND "uploaderUserId" IS NOT NULL;

ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "billingWorkspaceId" TEXT;
UPDATE "payments" SET "billingWorkspaceId" = 'ws_personal_' || "userId" WHERE "billingWorkspaceId" IS NULL AND "userId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "payments_billingWorkspaceId_purpose_createdAt_idx" ON "payments"("billingWorkspaceId", "purpose", "createdAt");
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_billingWorkspaceId_fkey";
ALTER TABLE "payments" ADD CONSTRAINT "payments_billingWorkspaceId_fkey"
  FOREIGN KEY ("billingWorkspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "campaign_settlements" ADD COLUMN IF NOT EXISTS "payoutAccountId" TEXT;
CREATE INDEX IF NOT EXISTS "campaign_settlements_payoutAccountId_idx" ON "campaign_settlements"("payoutAccountId");
ALTER TABLE "campaign_settlements" DROP CONSTRAINT IF EXISTS "campaign_settlements_payoutAccountId_fkey";
ALTER TABLE "campaign_settlements" ADD CONSTRAINT "campaign_settlements_payoutAccountId_fkey"
  FOREIGN KEY ("payoutAccountId") REFERENCES "payout_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Revenue engine ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "promotion_packages" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "placement" TEXT NOT NULL,
  "durationDays" INTEGER NOT NULL,
  "price" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "promotion_packages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_packages_key_key" ON "promotion_packages"("key");
CREATE INDEX IF NOT EXISTS "promotion_packages_active_sortOrder_idx" ON "promotion_packages"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "promotion_orders" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "packageId" TEXT NOT NULL,
  "paymentId" TEXT,
  "createdByUserId" TEXT NOT NULL,
  "status" "PromotionStatus" NOT NULL DEFAULT 'draft',
  "price" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "startAt" TIMESTAMP(3),
  "endAt" TIMESTAMP(3),
  "impressions" INTEGER NOT NULL DEFAULT 0,
  "clicks" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "promotion_orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_orders_paymentId_key" ON "promotion_orders"("paymentId");
CREATE INDEX IF NOT EXISTS "promotion_orders_workspaceId_status_createdAt_idx" ON "promotion_orders"("workspaceId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "promotion_orders_productId_status_startAt_endAt_idx" ON "promotion_orders"("productId", "status", "startAt", "endAt");
ALTER TABLE "promotion_orders" ADD CONSTRAINT "promotion_orders_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_orders" ADD CONSTRAINT "promotion_orders_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_orders" ADD CONSTRAINT "promotion_orders_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "promotion_packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "promotion_orders" ADD CONSTRAINT "promotion_orders_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "promotion_orders" ADD CONSTRAINT "promotion_orders_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "plans" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "monthlyPrice" INTEGER NOT NULL DEFAULT 0,
  "yearlyPrice" INTEGER NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "entitlements" JSONB NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "plans_key_key" ON "plans"("key");
CREATE INDEX IF NOT EXISTS "plans_active_sortOrder_idx" ON "plans"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'active',
  "billingCycle" "BillingCycle" NOT NULL DEFAULT 'monthly',
  "currentPeriodStart" TIMESTAMP(3) NOT NULL,
  "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "providerReference" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "subscriptions_workspaceId_status_currentPeriodEnd_idx" ON "subscriptions"("workspaceId", "status", "currentPeriodEnd");
CREATE INDEX IF NOT EXISTS "subscriptions_planId_status_idx" ON "subscriptions"("planId", "status");
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "subscription_payments" (
  "id" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "subscription_payments_paymentId_key" ON "subscription_payments"("paymentId");
CREATE INDEX IF NOT EXISTS "subscription_payments_subscriptionId_createdAt_idx" ON "subscription_payments"("subscriptionId", "createdAt");
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "b2b_insight_products" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "price" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "data" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "b2b_insight_products_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "b2b_insight_products_slug_key" ON "b2b_insight_products"("slug");
CREATE INDEX IF NOT EXISTS "b2b_insight_products_status_createdAt_idx" ON "b2b_insight_products"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "b2b_purchases" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "insightProductId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "accessExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "b2b_purchases_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "b2b_purchases_paymentId_key" ON "b2b_purchases"("paymentId");
CREATE INDEX IF NOT EXISTS "b2b_purchases_workspaceId_createdAt_idx" ON "b2b_purchases"("workspaceId", "createdAt");
ALTER TABLE "b2b_purchases" ADD CONSTRAINT "b2b_purchases_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "b2b_purchases" ADD CONSTRAINT "b2b_purchases_insightProductId_fkey" FOREIGN KEY ("insightProductId") REFERENCES "b2b_insight_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "b2b_purchases" ADD CONSTRAINT "b2b_purchases_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "b2b_purchases" ADD CONSTRAINT "b2b_purchases_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "analytics_events" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT,
  "actorUserId" TEXT,
  "eventType" TEXT NOT NULL,
  "entityType" TEXT,
  "entityId" TEXT,
  "entitySlug" TEXT,
  "source" TEXT,
  "sessionKey" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "analytics_events_workspaceId_eventType_createdAt_idx" ON "analytics_events"("workspaceId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_entityType_entityId_eventType_createdAt_idx" ON "analytics_events"("entityType", "entityId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_entityType_entitySlug_eventType_createdAt_idx" ON "analytics_events"("entityType", "entitySlug", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_actorUserId_createdAt_idx" ON "analytics_events"("actorUserId", "createdAt");
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Catalog records are intentionally inactive until business pricing is set.
INSERT INTO "promotion_packages" ("id", "key", "title", "description", "placement", "durationDays", "price", "active", "sortOrder", "metadata", "updatedAt") VALUES
  ('promo_boost', 'boost', 'Boost', 'برجسته‌سازی محدود محصول', 'product_discovery', 3, 0, false, 10, '{"requiresPriceConfiguration":true}'::jsonb, CURRENT_TIMESTAMP),
  ('promo_featured', 'featured', 'Featured', 'جایگاه ویژه با برچسب تبلیغاتی شفاف', 'featured_slot', 7, 0, false, 20, '{"requiresPriceConfiguration":true,"sponsored":true}'::jsonb, CURRENT_TIMESTAMP),
  ('promo_launch', 'launch', 'Launch', 'بسته لانچ شامل جایگاه ویژه و کشف هفتگی', 'launch_package', 7, 0, false, 30, '{"requiresPriceConfiguration":true,"sponsored":true}'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "plans" ("id", "key", "name", "description", "monthlyPrice", "yearlyPrice", "active", "entitlements", "sortOrder", "updatedAt") VALUES
  ('plan_free', 'free', 'رایگان', 'حضور پایه، ثبت محتوا و آمار پایه', 0, 0, true, '{"basic_analytics":true,"products":true,"needs":true,"campaigns":true}'::jsonb, 10, CURRENT_TIMESTAMP),
  ('plan_pro', 'pro', 'Ravaj Pro', 'ابزار رشد، تحلیل پیشرفته و امکانات تیمی', 0, 0, false, '{"advanced_analytics":true,"traffic_sources":true,"data_export":true,"advanced_profile":true,"team_features":true,"priority_support":true,"requiresPriceConfiguration":true}'::jsonb, 20, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- Demand intent replaces direct payments on Needs. Amount is a non-binding,
-- aggregated signal only and never represents collected funds.
CREATE TABLE "need_demand_signals" (
  "id" TEXT NOT NULL,
  "needId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'willing_to_pay',
  "amount" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "need_demand_signals_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "need_demand_signals_needId_userId_type_key" ON "need_demand_signals"("needId", "userId", "type");
CREATE INDEX "need_demand_signals_needId_type_createdAt_idx" ON "need_demand_signals"("needId", "type", "createdAt");
CREATE INDEX "need_demand_signals_userId_createdAt_idx" ON "need_demand_signals"("userId", "createdAt");
ALTER TABLE "need_demand_signals" ADD CONSTRAINT "need_demand_signals_needId_fkey" FOREIGN KEY ("needId") REFERENCES "needs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "need_demand_signals" ADD CONSTRAINT "need_demand_signals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "workspace_followers" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_followers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "workspace_followers_workspaceId_userId_key" ON "workspace_followers"("workspaceId", "userId");
CREATE INDEX "workspace_followers_userId_createdAt_idx" ON "workspace_followers"("userId", "createdAt");
CREATE INDEX "workspace_followers_workspaceId_createdAt_idx" ON "workspace_followers"("workspaceId", "createdAt");
ALTER TABLE "workspace_followers" ADD CONSTRAINT "workspace_followers_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workspace_followers" ADD CONSTRAINT "workspace_followers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
