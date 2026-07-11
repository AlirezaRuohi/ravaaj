-- Campaign finance, fulfillment and lifecycle are normalized here.  The
-- migration is intentionally backward-compatible with existing JSON rewards.
ALTER TABLE "campaigns"
  ADD COLUMN "lifecycleStatus" TEXT NOT NULL DEFAULT 'draft',
  ADD COLUMN "fundingModel" TEXT NOT NULL DEFAULT 'all-or-nothing',
  ADD COLUMN "fundStatus" TEXT NOT NULL DEFAULT 'collecting',
  ADD COLUMN "endAt" TIMESTAMP(3),
  ADD COLUMN "scheduledPublishAt" TIMESTAMP(3),
  ADD COLUMN "endedAt" TIMESTAMP(3),
  ADD COLUMN "failedAt" TIMESTAMP(3),
  ADD COLUMN "discussionsClosed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "platformFeeAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "creatorNetAmount" INTEGER NOT NULL DEFAULT 0;

UPDATE "campaigns"
SET
  "fundingModel" = COALESCE(NULLIF("metadata"->>'fundingModel', ''), 'all-or-nothing'),
  "lifecycleStatus" = CASE
    WHEN "status"::text = 'draft' THEN 'draft'
    WHEN "status"::text IN ('pending_review', 'needs_edit') THEN 'pending_review'
    WHEN "status"::text = 'paused' THEN 'paused'
    WHEN "status"::text IN ('approved', 'published') THEN 'active'
    ELSE 'archived'
  END,
  "endAt" = COALESCE(
    "publishedAt",
    "createdAt"
  ) + make_interval(days => LEAST(365, GREATEST(1, COALESCE(NULLIF(regexp_replace("metadata"->>'durationDays', '[^0-9]', '', 'g'), '')::integer, 30))));

ALTER TABLE "discussions"
  ADD COLUMN "moderationStatus" TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN "reportCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "editedAt" TIMESTAMP(3),
  ADD COLUMN "deletedAt" TIMESTAMP(3);

ALTER TABLE "campaign_updates"
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "payments"
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "refundedAt" TIMESTAMP(3),
  ADD COLUMN "refundReason" TEXT;

CREATE TABLE "campaign_rewards" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "legacyId" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "kind" TEXT NOT NULL DEFAULT 'physical',
  "amount" INTEGER NOT NULL,
  "capacity" INTEGER,
  "reservedCount" INTEGER NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "deliveryEstimate" TEXT,
  "requiresShipping" BOOLEAN NOT NULL DEFAULT true,
  "addressRequired" BOOLEAN NOT NULL DEFAULT true,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_rewards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_orders" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "userId" TEXT,
  "rewardId" TEXT,
  "amount" INTEGER NOT NULL,
  "fulfillmentStatus" TEXT NOT NULL DEFAULT 'pending_preparation',
  "privacyMode" TEXT NOT NULL DEFAULT 'anonymous',
  "hideAmount" BOOLEAN NOT NULL DEFAULT false,
  "publicDisplayName" TEXT,
  "recipientName" TEXT,
  "recipientPhone" TEXT,
  "shippingAddress" TEXT,
  "postalCode" TEXT,
  "trackingCode" TEXT,
  "carrier" TEXT,
  "fulfillmentNote" TEXT,
  "fulfilledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_settlements" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "grossAmount" INTEGER NOT NULL DEFAULT 0,
  "feeAmount" INTEGER NOT NULL DEFAULT 0,
  "netAmount" INTEGER NOT NULL DEFAULT 0,
  "refundedAmount" INTEGER NOT NULL DEFAULT 0,
  "eligibleAt" TIMESTAMP(3),
  "processedAt" TIMESTAMP(3),
  "settledAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_settlements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_stop_requests" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "requestedById" TEXT,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "refundDecision" TEXT NOT NULL DEFAULT 'review',
  "adminNote" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_stop_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_roadmap_items" (
  "id" TEXT NOT NULL, "campaignId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT, "status" TEXT NOT NULL DEFAULT 'planned',
  "isCurrent" BOOLEAN NOT NULL DEFAULT false, "plannedAt" TIMESTAMP(3),
  "actualAt" TIMESTAMP(3), "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_roadmap_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_faqs" (
  "id" TEXT NOT NULL, "campaignId" TEXT NOT NULL, "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL, "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_faqs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_media" (
  "id" TEXT NOT NULL, "campaignId" TEXT NOT NULL, "type" TEXT NOT NULL,
  "url" TEXT NOT NULL, "posterUrl" TEXT, "title" TEXT, "alt" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "campaign_media_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "discussion_reports" (
  "id" TEXT NOT NULL,
  "discussionId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "note" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "discussion_reports_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payments_idempotencyKey_key" ON "payments"("idempotencyKey");
CREATE INDEX "payments_campaignId_status_idx" ON "payments"("campaignId", "status");
CREATE INDEX "campaigns_lifecycleStatus_endAt_idx" ON "campaigns"("lifecycleStatus", "endAt");
CREATE INDEX "campaigns_scheduledPublishAt_idx" ON "campaigns"("scheduledPublishAt");
CREATE INDEX "campaigns_productId_idx" ON "campaigns"("productId");
CREATE INDEX "campaigns_needId_idx" ON "campaigns"("needId");
CREATE UNIQUE INDEX "campaign_rewards_campaignId_legacyId_key" ON "campaign_rewards"("campaignId", "legacyId");
CREATE INDEX "campaign_rewards_campaignId_active_sortOrder_idx" ON "campaign_rewards"("campaignId", "active", "sortOrder");
CREATE UNIQUE INDEX "campaign_orders_paymentId_key" ON "campaign_orders"("paymentId");
CREATE INDEX "campaign_orders_campaignId_fulfillmentStatus_idx" ON "campaign_orders"("campaignId", "fulfillmentStatus");
CREATE INDEX "campaign_orders_userId_createdAt_idx" ON "campaign_orders"("userId", "createdAt");
CREATE INDEX "campaign_orders_rewardId_idx" ON "campaign_orders"("rewardId");
CREATE UNIQUE INDEX "campaign_settlements_campaignId_key" ON "campaign_settlements"("campaignId");
CREATE INDEX "campaign_settlements_status_eligibleAt_idx" ON "campaign_settlements"("status", "eligibleAt");
CREATE INDEX "campaign_stop_requests_campaignId_status_idx" ON "campaign_stop_requests"("campaignId", "status");
CREATE INDEX "campaign_stop_requests_status_createdAt_idx" ON "campaign_stop_requests"("status", "createdAt");
CREATE INDEX "campaign_roadmap_items_campaignId_sortOrder_idx" ON "campaign_roadmap_items"("campaignId", "sortOrder");
CREATE UNIQUE INDEX "campaign_roadmap_one_current_idx" ON "campaign_roadmap_items"("campaignId") WHERE "isCurrent" = true;
CREATE INDEX "campaign_faqs_campaignId_sortOrder_idx" ON "campaign_faqs"("campaignId", "sortOrder");
CREATE INDEX "campaign_media_campaignId_sortOrder_idx" ON "campaign_media"("campaignId", "sortOrder");
CREATE UNIQUE INDEX "discussion_reports_discussionId_reporterId_key" ON "discussion_reports"("discussionId", "reporterId");
CREATE INDEX "discussion_reports_status_createdAt_idx" ON "discussion_reports"("status", "createdAt");

-- Convert legacy JSON rewards once. Stable legacyId keeps old checkout links valid.
INSERT INTO "campaign_rewards" (
  "id", "campaignId", "legacyId", "title", "description", "kind", "amount",
  "capacity", "sortOrder", "deliveryEstimate", "requiresShipping", "addressRequired", "updatedAt"
)
SELECT
  'crw_' || md5(c."id" || ':' || COALESCE(r.value->>'id', r.ordinality::text)),
  c."id",
  COALESCE(r.value->>'id', 'reward-' || r.ordinality::text),
  r.value->>'title',
  NULLIF(r.value->>'description', ''),
  COALESCE(NULLIF(r.value->>'kind', ''), 'physical'),
  COALESCE(NULLIF(regexp_replace(COALESCE(r.value->>'minAmount', r.value->>'amount', '0'), '[^0-9]', '', 'g'), '')::integer, 0),
  NULLIF(regexp_replace(COALESCE(r.value->>'limit', ''), '[^0-9]', '', 'g'), '')::integer,
  r.ordinality::integer - 1,
  NULLIF(r.value->>'delivery', ''),
  CASE WHEN r.value->>'requiresShipping' IN ('true', 'false') THEN (r.value->>'requiresShipping')::boolean ELSE COALESCE(r.value->>'kind', 'physical') = 'physical' END,
  CASE WHEN r.value->>'addressRequired' IN ('true', 'false') THEN (r.value->>'addressRequired')::boolean ELSE COALESCE(r.value->>'kind', 'physical') = 'physical' END,
  CURRENT_TIMESTAMP
FROM "campaigns" c
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(c."rewards", '[]'::jsonb)) WITH ORDINALITY AS r(value, ordinality)
WHERE COALESCE(r.value->>'title', '') <> '';

INSERT INTO "campaign_roadmap_items" ("id", "campaignId", "title", "description", "status", "isCurrent", "sortOrder", "updatedAt")
SELECT 'crm_' || md5(c."id" || ':' || r.ordinality::text), c."id", r.value->>'title', NULLIF(r.value->>'description', ''),
  CASE WHEN r.value->>'status' = 'done' THEN 'done' WHEN r.value->>'status' IN ('active', 'current') THEN 'active' ELSE 'planned' END,
  r.value->>'status' IN ('active', 'current'), r.ordinality::integer - 1, CURRENT_TIMESTAMP
FROM "campaigns" c
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(c."metadata"->'roadmap', '[]'::jsonb)) WITH ORDINALITY AS r(value, ordinality)
WHERE COALESCE(r.value->>'title', '') <> '';

-- Keep only the first legacy current milestone current.
WITH ranked AS (
  SELECT "id", row_number() OVER (PARTITION BY "campaignId" ORDER BY "sortOrder") AS n
  FROM "campaign_roadmap_items" WHERE "isCurrent" = true
)
UPDATE "campaign_roadmap_items" item SET "isCurrent" = false, "status" = 'planned'
FROM ranked WHERE item."id" = ranked."id" AND ranked.n > 1;

INSERT INTO "campaign_faqs" ("id", "campaignId", "question", "answer", "sortOrder", "updatedAt")
SELECT 'cfq_' || md5(c."id" || ':' || f.ordinality::text), c."id",
  COALESCE(f.value->>'q', f.value->>'question', f.value->>'title'),
  COALESCE(f.value->>'a', f.value->>'answer', f.value->>'description'),
  f.ordinality::integer - 1, CURRENT_TIMESTAMP
FROM "campaigns" c
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(c."metadata"->'faq', '[]'::jsonb)) WITH ORDINALITY AS f(value, ordinality)
WHERE COALESCE(f.value->>'q', f.value->>'question', f.value->>'title', '') <> ''
  AND COALESCE(f.value->>'a', f.value->>'answer', f.value->>'description', '') <> '';

-- Historical string links may point at deleted rows. Clear them before adding
-- the foreign keys so deploy is deterministic and future links stay valid.
UPDATE "campaigns" c SET "productId" = NULL WHERE "productId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "products" p WHERE p."id" = c."productId");
UPDATE "campaigns" c SET "needId" = NULL WHERE "needId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "needs" n WHERE n."id" = c."needId");

ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_needId_fkey" FOREIGN KEY ("needId") REFERENCES "needs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaign_rewards" ADD CONSTRAINT "campaign_rewards_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_orders" ADD CONSTRAINT "campaign_orders_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_orders" ADD CONSTRAINT "campaign_orders_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_orders" ADD CONSTRAINT "campaign_orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaign_orders" ADD CONSTRAINT "campaign_orders_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "campaign_rewards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaign_settlements" ADD CONSTRAINT "campaign_settlements_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "campaign_stop_requests" ADD CONSTRAINT "campaign_stop_requests_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_stop_requests" ADD CONSTRAINT "campaign_stop_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "campaign_roadmap_items" ADD CONSTRAINT "campaign_roadmap_items_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_faqs" ADD CONSTRAINT "campaign_faqs_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "campaign_media" ADD CONSTRAINT "campaign_media_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "discussion_reports" ADD CONSTRAINT "discussion_reports_discussionId_fkey" FOREIGN KEY ("discussionId") REFERENCES "discussions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "discussion_reports" ADD CONSTRAINT "discussion_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
