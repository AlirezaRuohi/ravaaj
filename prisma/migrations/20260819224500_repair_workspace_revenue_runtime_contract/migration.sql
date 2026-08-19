-- Repair the Workspace/Revenue runtime contract after rolling or partially applied deployments.
-- This migration is intentionally idempotent and never overwrites organization ownership.

-- ── Enum contract ────────────────────────────────────────────────────────────
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'promotion_purchase';
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'subscription_payment';
ALTER TYPE "PaymentPurpose" ADD VALUE IF NOT EXISTS 'b2b_purchase';

DO $$ BEGIN CREATE TYPE "WorkspaceType" AS ENUM ('personal', 'organization'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "WorkspaceStatus" AS ENUM ('active', 'suspended', 'archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "WorkspaceMemberRole" AS ENUM ('owner', 'admin', 'content', 'finance'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "OrganizationType" AS ENUM ('startup', 'company', 'brand', 'team', 'other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "VerificationStatus" AS ENUM ('unverified', 'pending', 'verified', 'rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PromotionStatus" AS ENUM ('draft', 'pending_payment', 'scheduled', 'active', 'completed', 'canceled', 'failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SubscriptionStatus" AS ENUM ('trialing', 'active', 'past_due', 'canceled', 'expired'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BillingCycle" AS ENUM ('monthly', 'yearly'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TYPE "WorkspaceType" ADD VALUE IF NOT EXISTS 'personal';
ALTER TYPE "WorkspaceType" ADD VALUE IF NOT EXISTS 'organization';
ALTER TYPE "WorkspaceStatus" ADD VALUE IF NOT EXISTS 'active';
ALTER TYPE "WorkspaceStatus" ADD VALUE IF NOT EXISTS 'suspended';
ALTER TYPE "WorkspaceStatus" ADD VALUE IF NOT EXISTS 'archived';
ALTER TYPE "WorkspaceMemberRole" ADD VALUE IF NOT EXISTS 'owner';
ALTER TYPE "WorkspaceMemberRole" ADD VALUE IF NOT EXISTS 'admin';
ALTER TYPE "WorkspaceMemberRole" ADD VALUE IF NOT EXISTS 'content';
ALTER TYPE "WorkspaceMemberRole" ADD VALUE IF NOT EXISTS 'finance';
ALTER TYPE "OrganizationType" ADD VALUE IF NOT EXISTS 'startup';
ALTER TYPE "OrganizationType" ADD VALUE IF NOT EXISTS 'company';
ALTER TYPE "OrganizationType" ADD VALUE IF NOT EXISTS 'brand';
ALTER TYPE "OrganizationType" ADD VALUE IF NOT EXISTS 'team';
ALTER TYPE "OrganizationType" ADD VALUE IF NOT EXISTS 'other';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'unverified';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'verified';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'rejected';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'draft';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'pending_payment';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'scheduled';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'active';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'completed';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'canceled';
ALTER TYPE "PromotionStatus" ADD VALUE IF NOT EXISTS 'failed';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'trialing';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'active';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'past_due';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'canceled';
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'expired';
ALTER TYPE "BillingCycle" ADD VALUE IF NOT EXISTS 'monthly';
ALTER TYPE "BillingCycle" ADD VALUE IF NOT EXISTS 'yearly';

-- ── Workspace tables ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "type" "WorkspaceType" NOT NULL,
  "displayName" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "avatar" TEXT,
  "bio" TEXT,
  "websiteUrl" TEXT,
  "status" "WorkspaceStatus" NOT NULL DEFAULT 'active',
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "type" "WorkspaceType";
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "displayName" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "avatar" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "bio" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "websiteUrl" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "status" "WorkspaceStatus" DEFAULT 'active';
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "workspaces_slug_key" ON "workspaces"("slug");
CREATE INDEX IF NOT EXISTS "workspaces_type_status_createdAt_idx" ON "workspaces"("type", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "workspaces_createdByUserId_idx" ON "workspaces"("createdByUserId");

CREATE TABLE IF NOT EXISTS "workspace_members" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" "WorkspaceMemberRole" NOT NULL DEFAULT 'content',
  "status" TEXT NOT NULL DEFAULT 'active',
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "role" "WorkspaceMemberRole" DEFAULT 'content';
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'active';
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "joinedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "workspace_members" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_members_workspaceId_userId_key" ON "workspace_members"("workspaceId", "userId");
CREATE INDEX IF NOT EXISTS "workspace_members_userId_status_idx" ON "workspace_members"("userId", "status");

CREATE TABLE IF NOT EXISTS "workspace_followers" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "workspace_followers" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "workspace_followers" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "workspace_followers" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_followers_workspaceId_userId_key" ON "workspace_followers"("workspaceId", "userId");
CREATE INDEX IF NOT EXISTS "workspace_followers_userId_createdAt_idx" ON "workspace_followers"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "workspace_followers_workspaceId_createdAt_idx" ON "workspace_followers"("workspaceId", "createdAt");

CREATE TABLE IF NOT EXISTS "workspace_invites" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "invitedByUserId" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "role" "WorkspaceMemberRole" NOT NULL DEFAULT 'content',
  "tokenHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "invitedByUserId" TEXT;
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "role" "WorkspaceMemberRole" DEFAULT 'content';
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "tokenHash" TEXT;
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'pending';
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "acceptedAt" TIMESTAMP(3);
ALTER TABLE "workspace_invites" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_invites_tokenHash_key" ON "workspace_invites"("tokenHash");
CREATE INDEX IF NOT EXISTS "workspace_invites_workspaceId_status_createdAt_idx" ON "workspace_invites"("workspaceId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "workspace_invites_email_status_idx" ON "workspace_invites"("email", "status");
CREATE INDEX IF NOT EXISTS "workspace_invites_phone_status_idx" ON "workspace_invites"("phone", "status");

CREATE TABLE IF NOT EXISTS "organization_profiles" (
  "id" TEXT NOT NULL PRIMARY KEY,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "organizationType" "OrganizationType";
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "legalStatus" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "legalName" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "registrationNumber" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "nationalId" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "economicCode" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "industry" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "verificationStatus" "VerificationStatus" DEFAULT 'unverified';
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "organization_profiles" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "organization_profiles_workspaceId_key" ON "organization_profiles"("workspaceId");

CREATE TABLE IF NOT EXISTS "billing_profiles" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "legalName" TEXT,
  "registrationNumber" TEXT,
  "nationalId" TEXT,
  "economicCode" TEXT,
  "billingAddress" TEXT,
  "financeEmail" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "legalName" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "registrationNumber" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "nationalId" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "economicCode" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "billingAddress" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "financeEmail" TEXT;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "billing_profiles" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "billing_profiles_workspaceId_key" ON "billing_profiles"("workspaceId");

CREATE TABLE IF NOT EXISTS "payout_accounts" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "holderType" TEXT NOT NULL DEFAULT 'person',
  "holderName" TEXT NOT NULL,
  "iban" TEXT NOT NULL,
  "status" "VerificationStatus" NOT NULL DEFAULT 'unverified',
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "verifiedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "holderType" TEXT DEFAULT 'person';
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "holderName" TEXT;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "iban" TEXT;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "status" "VerificationStatus" DEFAULT 'unverified';
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN DEFAULT false;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "payout_accounts" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "payout_accounts_workspaceId_iban_key" ON "payout_accounts"("workspaceId", "iban");
CREATE INDEX IF NOT EXISTS "payout_accounts_workspaceId_isDefault_idx" ON "payout_accounts"("workspaceId", "isDefault");

-- ── Compatibility columns on established tables ─────────────────────────────
ALTER TABLE "creators" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "creators" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "creators_workspaceId_key" ON "creators"("workspaceId");

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
CREATE INDEX IF NOT EXISTS "products_ownerWorkspaceId_status_updatedAt_idx" ON "products"("ownerWorkspaceId", "status", "updatedAt");
CREATE INDEX IF NOT EXISTS "products_createdByUserId_createdAt_idx" ON "products"("createdByUserId", "createdAt");

ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "needs" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
CREATE INDEX IF NOT EXISTS "needs_ownerWorkspaceId_status_updatedAt_idx" ON "needs"("ownerWorkspaceId", "status", "updatedAt");
CREATE INDEX IF NOT EXISTS "needs_createdByUserId_createdAt_idx" ON "needs"("createdByUserId", "createdAt");

ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "ownerWorkspaceId" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "platformFeeBps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "feePolicyVersion" TEXT;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "feeAcceptedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "campaigns_ownerWorkspaceId_lifecycleStatus_updatedAt_idx" ON "campaigns"("ownerWorkspaceId", "lifecycleStatus", "updatedAt");
CREATE INDEX IF NOT EXISTS "campaigns_createdByUserId_createdAt_idx" ON "campaigns"("createdByUserId", "createdAt");

ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
CREATE INDEX IF NOT EXISTS "media_assets_workspaceId_createdAt_idx" ON "media_assets"("workspaceId", "createdAt");

ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "billingWorkspaceId" TEXT;
CREATE INDEX IF NOT EXISTS "payments_billingWorkspaceId_purpose_createdAt_idx" ON "payments"("billingWorkspaceId", "purpose", "createdAt");

ALTER TABLE "campaign_settlements" ADD COLUMN IF NOT EXISTS "payoutAccountId" TEXT;
CREATE INDEX IF NOT EXISTS "campaign_settlements_payoutAccountId_idx" ON "campaign_settlements"("payoutAccountId");

-- ── Revenue and analytics tables ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "promotion_packages" (
  "id" TEXT NOT NULL PRIMARY KEY,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "key" TEXT;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "placement" TEXT;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "durationDays" INTEGER;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "price" INTEGER;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'IRT';
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "active" BOOLEAN DEFAULT true;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER DEFAULT 0;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "promotion_packages" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_packages_key_key" ON "promotion_packages"("key");

CREATE TABLE IF NOT EXISTS "promotion_orders" (
  "id" TEXT NOT NULL PRIMARY KEY,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "productId" TEXT;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "packageId" TEXT;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "paymentId" TEXT;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "status" "PromotionStatus" DEFAULT 'draft';
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "price" INTEGER DEFAULT 0;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'IRT';
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "startAt" TIMESTAMP(3);
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "endAt" TIMESTAMP(3);
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "impressions" INTEGER DEFAULT 0;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "clicks" INTEGER DEFAULT 0;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "promotion_orders" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "promotion_orders_paymentId_key" ON "promotion_orders"("paymentId");
CREATE INDEX IF NOT EXISTS "promotion_orders_workspaceId_status_createdAt_idx" ON "promotion_orders"("workspaceId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "promotion_orders_productId_status_startAt_endAt_idx" ON "promotion_orders"("productId", "status", "startAt", "endAt");

CREATE TABLE IF NOT EXISTS "plans" (
  "id" TEXT NOT NULL PRIMARY KEY,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "key" TEXT;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "name" TEXT;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "monthlyPrice" INTEGER DEFAULT 0;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "yearlyPrice" INTEGER DEFAULT 0;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'IRT';
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "active" BOOLEAN DEFAULT true;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "entitlements" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER DEFAULT 0;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "plans_key_key" ON "plans"("key");

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "id" TEXT NOT NULL PRIMARY KEY,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "planId" TEXT;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "status" "SubscriptionStatus" DEFAULT 'active';
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "billingCycle" "BillingCycle" DEFAULT 'monthly';
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "currentPeriodStart" TIMESTAMP(3);
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "currentPeriodEnd" TIMESTAMP(3);
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "cancelAtPeriodEnd" BOOLEAN DEFAULT false;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "providerReference" TEXT;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS "subscriptions_workspaceId_status_currentPeriodEnd_idx" ON "subscriptions"("workspaceId", "status", "currentPeriodEnd");
CREATE INDEX IF NOT EXISTS "subscriptions_planId_status_idx" ON "subscriptions"("planId", "status");

CREATE TABLE IF NOT EXISTS "subscription_payments" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "subscriptionId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "subscription_payments" ADD COLUMN IF NOT EXISTS "subscriptionId" TEXT;
ALTER TABLE "subscription_payments" ADD COLUMN IF NOT EXISTS "paymentId" TEXT;
ALTER TABLE "subscription_payments" ADD COLUMN IF NOT EXISTS "periodStart" TIMESTAMP(3);
ALTER TABLE "subscription_payments" ADD COLUMN IF NOT EXISTS "periodEnd" TIMESTAMP(3);
ALTER TABLE "subscription_payments" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "subscription_payments_paymentId_key" ON "subscription_payments"("paymentId");
CREATE INDEX IF NOT EXISTS "subscription_payments_subscriptionId_createdAt_idx" ON "subscription_payments"("subscriptionId", "createdAt");

CREATE TABLE IF NOT EXISTS "b2b_insight_products" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "price" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IRT',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "data" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "price" INTEGER DEFAULT 0;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "currency" TEXT DEFAULT 'IRT';
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'draft';
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "data" JSONB;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "b2b_insight_products" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "b2b_insight_products_slug_key" ON "b2b_insight_products"("slug");

CREATE TABLE IF NOT EXISTS "b2b_purchases" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "insightProductId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "accessExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "insightProductId" TEXT;
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "paymentId" TEXT;
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "accessExpiresAt" TIMESTAMP(3);
ALTER TABLE "b2b_purchases" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "b2b_purchases_paymentId_key" ON "b2b_purchases"("paymentId");
CREATE INDEX IF NOT EXISTS "b2b_purchases_workspaceId_createdAt_idx" ON "b2b_purchases"("workspaceId", "createdAt");

CREATE TABLE IF NOT EXISTS "analytics_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workspaceId" TEXT,
  "actorUserId" TEXT,
  "eventType" TEXT NOT NULL,
  "entityType" TEXT,
  "entityId" TEXT,
  "entitySlug" TEXT,
  "source" TEXT,
  "sessionKey" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "actorUserId" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "eventType" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "entityType" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "entityId" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "entitySlug" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "source" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "sessionKey" TEXT;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "analytics_events" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS "analytics_events_workspaceId_eventType_createdAt_idx" ON "analytics_events"("workspaceId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_entityType_entityId_eventType_createdAt_idx" ON "analytics_events"("entityType", "entityId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_entityType_entitySlug_eventType_createdAt_idx" ON "analytics_events"("entityType", "entitySlug", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_actorUserId_createdAt_idx" ON "analytics_events"("actorUserId", "createdAt");

CREATE TABLE IF NOT EXISTS "need_demand_signals" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "needId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'willing_to_pay',
  "amount" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "needId" TEXT;
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "type" TEXT DEFAULT 'willing_to_pay';
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "amount" INTEGER;
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "need_demand_signals" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "need_demand_signals_needId_userId_type_key" ON "need_demand_signals"("needId", "userId", "type");
CREATE INDEX IF NOT EXISTS "need_demand_signals_needId_type_createdAt_idx" ON "need_demand_signals"("needId", "type", "createdAt");
CREATE INDEX IF NOT EXISTS "need_demand_signals_userId_createdAt_idx" ON "need_demand_signals"("userId", "createdAt");

-- ── Safe backfill ────────────────────────────────────────────────────────────
-- Personal workspaces are deterministic. ON CONFLICT DO NOTHING makes this safe
-- even if a previous deployment already created some of them.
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
ON CONFLICT DO NOTHING;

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
WHERE EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || u."id")
ON CONFLICT ("workspaceId", "userId") DO NOTHING;

UPDATE "creators"
SET "workspaceId" = 'ws_personal_' || "userId"
WHERE "workspaceId" IS NULL
  AND "userId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "creators"."userId");

UPDATE "products"
SET "ownerWorkspaceId" = 'ws_personal_' || "creatorId"
WHERE "ownerWorkspaceId" IS NULL
  AND "creatorId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "products"."creatorId");
UPDATE "products" SET "createdByUserId" = "creatorId" WHERE "createdByUserId" IS NULL AND "creatorId" IS NOT NULL;

UPDATE "needs"
SET "ownerWorkspaceId" = 'ws_personal_' || "authorUserId"
WHERE "ownerWorkspaceId" IS NULL
  AND "authorUserId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "needs"."authorUserId");
UPDATE "needs" SET "createdByUserId" = "authorUserId" WHERE "createdByUserId" IS NULL AND "authorUserId" IS NOT NULL;

UPDATE "campaigns"
SET "ownerWorkspaceId" = 'ws_personal_' || "creatorId"
WHERE "ownerWorkspaceId" IS NULL
  AND "creatorId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "campaigns"."creatorId");
UPDATE "campaigns" SET "createdByUserId" = "creatorId" WHERE "createdByUserId" IS NULL AND "creatorId" IS NOT NULL;
UPDATE "campaigns"
SET "platformFeeBps" = ROUND(COALESCE("feePercent", 0) * 100)::INTEGER,
    "feePolicyVersion" = COALESCE("feePolicyVersion", 'legacy-v1')
WHERE COALESCE("platformFeeBps", 0) = 0 AND COALESCE("feePercent", 0) > 0;

UPDATE "media_assets"
SET "workspaceId" = 'ws_personal_' || "uploaderUserId"
WHERE "workspaceId" IS NULL
  AND "uploaderUserId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "media_assets"."uploaderUserId");

UPDATE "payments"
SET "billingWorkspaceId" = 'ws_personal_' || "userId"
WHERE "billingWorkspaceId" IS NULL
  AND "userId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || "payments"."userId");

-- Preserve verified legacy settlement IBANs if the normalized account is absent.
INSERT INTO "payout_accounts" ("id", "workspaceId", "holderType", "holderName", "iban", "status", "isDefault", "verifiedAt", "metadata", "createdAt", "updatedAt")
SELECT
  'payout_legacy_' || c."id",
  c."workspaceId",
  'person',
  COALESCE(NULLIF(BTRIM(c."metadata"->>'settlementAccountHolderName'), ''), w."displayName", 'دارنده حساب'),
  UPPER(REGEXP_REPLACE(c."metadata"->>'settlementIban', '[[:space:]]+', '', 'g')),
  CASE WHEN LOWER(COALESCE(c."metadata"->>'settlementIbanStatus', 'pending')) = 'verified'
    THEN 'verified'::"VerificationStatus" ELSE 'pending'::"VerificationStatus" END,
  true,
  CASE WHEN LOWER(COALESCE(c."metadata"->>'settlementIbanStatus', 'pending')) = 'verified' THEN CURRENT_TIMESTAMP ELSE NULL END,
  jsonb_build_object('migratedFromCreatorMetadata', true, 'repairMigration', true),
  COALESCE(c."createdAt", CURRENT_TIMESTAMP),
  CURRENT_TIMESTAMP
FROM "creators" c
JOIN "workspaces" w ON w."id" = c."workspaceId"
WHERE c."workspaceId" IS NOT NULL
  AND UPPER(REGEXP_REPLACE(COALESCE(c."metadata"->>'settlementIban', ''), '[[:space:]]+', '', 'g')) ~ '^IR[0-9]{24}$'
ON CONFLICT ("workspaceId", "iban") DO NOTHING;

-- Catalog remains deliberately inactive until pricing is configured.
INSERT INTO "promotion_packages" ("id", "key", "title", "description", "placement", "durationDays", "price", "active", "sortOrder", "metadata", "updatedAt") VALUES
  ('promo_boost', 'boost', 'Boost', 'برجسته‌سازی محدود محصول', 'product_discovery', 3, 0, false, 10, '{"requiresPriceConfiguration":true}'::jsonb, CURRENT_TIMESTAMP),
  ('promo_featured', 'featured', 'Featured', 'جایگاه ویژه با برچسب تبلیغاتی شفاف', 'featured_slot', 7, 0, false, 20, '{"requiresPriceConfiguration":true,"sponsored":true}'::jsonb, CURRENT_TIMESTAMP),
  ('promo_launch', 'launch', 'Launch', 'بسته لانچ شامل جایگاه ویژه و کشف هفتگی', 'launch_package', 7, 0, false, 30, '{"requiresPriceConfiguration":true,"sponsored":true}'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "plans" ("id", "key", "name", "description", "monthlyPrice", "yearlyPrice", "active", "entitlements", "sortOrder", "updatedAt") VALUES
  ('plan_free', 'free', 'رایگان', 'حضور پایه، ثبت محتوا و آمار پایه', 0, 0, true, '{"basic_analytics":true,"products":true,"needs":true,"campaigns":true}'::jsonb, 10, CURRENT_TIMESTAMP),
  ('plan_pro', 'pro', 'Ravaj Pro', 'ابزار رشد، تحلیل پیشرفته و امکانات تیمی', 0, 0, false, '{"advanced_analytics":true,"traffic_sources":true,"data_export":true,"advanced_profile":true,"team_features":true,"priority_support":true,"requiresPriceConfiguration":true}'::jsonb, 20, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
