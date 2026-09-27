-- Product analytics phase 1: additive schema only.
ALTER TABLE "entity_interactions" ADD COLUMN IF NOT EXISTS "productId" TEXT;

CREATE TABLE IF NOT EXISTS "product_analytics_events" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "productId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "actorUserId" TEXT,
  "anonymousId" TEXT,
  "sessionId" TEXT,
  "pageViewId" TEXT,
  "exposureId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "entryPath" TEXT,
  "entryAt" TIMESTAMP(3),
  "referrerHost" TEXT,
  "acquisitionChannel" TEXT,
  "utmSource" TEXT,
  "utmMedium" TEXT,
  "utmCampaign" TEXT,
  "utmContent" TEXT,
  "utmTerm" TEXT,
  "discoveryPlacement" TEXT,
  "discoveryPath" TEXT,
  "placementId" TEXT,
  "discoveryAt" TIMESTAMP(3),
  "promotionOrderId" TEXT,
  "targetKind" TEXT,
  "attributionMethod" TEXT,
  "attributionVersion" INTEGER NOT NULL DEFAULT 1,
  "qualityStatus" TEXT NOT NULL DEFAULT 'accepted',
  "qualityReason" TEXT,
  "metadata" JSONB,
  CONSTRAINT "product_analytics_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "product_interaction_events" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "interactionType" TEXT NOT NULL,
  "transition" TEXT NOT NULL,
  "sessionId" TEXT,
  "anonymousId" TEXT,
  "acquisitionChannel" TEXT,
  "discoveryPlacement" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" JSONB,
  CONSTRAINT "product_interaction_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "product_analytics_daily" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "reportDate" TIMESTAMP(3) NOT NULL,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "validViews" INTEGER NOT NULL DEFAULT 0,
  "sessions" INTEGER NOT NULL DEFAULT 0,
  "outboundClicks" INTEGER NOT NULL DEFAULT 0,
  "cardImpressions" INTEGER NOT NULL DEFAULT 0,
  "cardClicks" INTEGER NOT NULL DEFAULT 0,
  "interactionAdds" INTEGER NOT NULL DEFAULT 0,
  "interactionRemoves" INTEGER NOT NULL DEFAULT 0,
  "lastAggregatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_daily_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "product_analytics_ingestion_stats" (
  "id" TEXT NOT NULL,
  "bucketAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_ingestion_stats_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "product_analytics_ingestion_stats_bucketAt_status_reason_key"
ON "product_analytics_ingestion_stats"("bucketAt","status","reason");
CREATE INDEX IF NOT EXISTS "product_analytics_ingestion_stats_bucketAt_status_idx"
ON "product_analytics_ingestion_stats"("bucketAt","status");
CREATE INDEX IF NOT EXISTS "product_analytics_ingestion_stats_lastSeenAt_idx"
ON "product_analytics_ingestion_stats"("lastSeenAt");

CREATE UNIQUE INDEX IF NOT EXISTS "product_analytics_events_eventId_key" ON "product_analytics_events"("eventId");
CREATE UNIQUE INDEX IF NOT EXISTS "product_interaction_events_eventId_key" ON "product_interaction_events"("eventId");
CREATE UNIQUE INDEX IF NOT EXISTS "product_interaction_events_requestId_key" ON "product_interaction_events"("requestId");
CREATE UNIQUE INDEX IF NOT EXISTS "product_analytics_daily_productId_reportDate_schemaVersion_key" ON "product_analytics_daily"("productId","reportDate","schemaVersion");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_occurredAt_idx" ON "product_analytics_events"("productId","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_eventType_occurredAt_idx" ON "product_analytics_events"("productId","eventType","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_sessionId_occurredAt_idx" ON "product_analytics_events"("productId","sessionId","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_anonymousId_occurredAt_idx" ON "product_analytics_events"("productId","anonymousId","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_acquisitionChannel_occurredAt_idx" ON "product_analytics_events"("productId","acquisitionChannel","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_productId_discoveryPlacement_occurredAt_idx" ON "product_analytics_events"("productId","discoveryPlacement","occurredAt");
CREATE INDEX IF NOT EXISTS "product_analytics_events_qualityStatus_occurredAt_productId_idx" ON "product_analytics_events"("qualityStatus","occurredAt","productId");
CREATE INDEX IF NOT EXISTS "products_status_publishedAt_id_idx" ON "products"("status","publishedAt","id");
CREATE INDEX IF NOT EXISTS "products_category_status_updatedAt_id_idx" ON "products"("category","status","updatedAt","id");
CREATE INDEX IF NOT EXISTS "products_scheduledApprovalAt_id_idx"
ON "products"((("metadata"->>'scheduledApprovalAt')), "id")
WHERE COALESCE("metadata"->>'scheduledApprovalAt','') <> '';
CREATE INDEX IF NOT EXISTS "product_interaction_events_productId_interactionType_occurredAt_idx" ON "product_interaction_events"("productId","interactionType","occurredAt");
CREATE INDEX IF NOT EXISTS "entity_interactions_productId_type_createdAt_idx" ON "entity_interactions"("productId","type","createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "entity_interactions_product_user_type_key" ON "entity_interactions"("userId","productId","type") WHERE "entityType" = 'product' AND "productId" IS NOT NULL;

ALTER TABLE "entity_interactions" ADD CONSTRAINT "entity_interactions_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_analytics_events" ADD CONSTRAINT "product_analytics_events_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_analytics_events" ADD CONSTRAINT "product_analytics_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_interaction_events" ADD CONSTRAINT "product_interaction_events_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_interaction_events" ADD CONSTRAINT "product_interaction_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_analytics_daily" ADD CONSTRAINT "product_analytics_daily_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing active product interactions are backfilled by the resumable
-- scripts/product-analytics-backfill.ts command after this additive migration.
-- The script never fabricates historical "added" events and reports unresolved slugs.
