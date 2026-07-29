-- Durable upload sessions, quota ledger, processing queue and media inventory.
-- Redis remains useful for locks/rate limits but is no longer authoritative.

CREATE TABLE "media_upload_sessions" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "pathname" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "expectedBytes" INTEGER NOT NULL,
  "metadata" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'reserved',
  "blobUrl" TEXT,
  "blobContentType" TEXT,
  "result" JSONB,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "uploadedAt" TIMESTAMP(3),
  "queuedAt" TIMESTAMP(3),
  "processingAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "rejectedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  CONSTRAINT "media_upload_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "media_quota_ledger" (
  "id" TEXT NOT NULL,
  "reservationKey" TEXT NOT NULL,
  "sessionId" TEXT,
  "userId" TEXT NOT NULL,
  "ipHash" TEXT NOT NULL,
  "reservedBytes" INTEGER NOT NULL,
  "committedBytes" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'reserved',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "committedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_quota_ledger_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "media_processing_jobs" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMP(3),
  "lockedBy" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "durationMs" INTEGER,
  "lastError" TEXT,
  "result" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_processing_jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "media_assets" (
  "id" TEXT NOT NULL,
  "uploadSessionId" TEXT,
  "uploaderUserId" TEXT,
  "ownerType" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "assetType" TEXT NOT NULL,
  "usageContext" TEXT NOT NULL,
  "storageProvider" TEXT NOT NULL,
  "storageAccess" TEXT NOT NULL,
  "pathname" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "publicUrl" TEXT,
  "posterUrl" TEXT,
  "thumbnailUrl" TEXT,
  "mimeType" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "storedName" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "sourceSize" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "width" INTEGER,
  "height" INTEGER,
  "durationSeconds" DOUBLE PRECISION,
  "status" TEXT NOT NULL DEFAULT 'pending_review',
  "reviewStatus" TEXT NOT NULL DEFAULT 'pending_review',
  "riskLevel" TEXT NOT NULL DEFAULT 'low',
  "publicVisibility" TEXT NOT NULL DEFAULT 'hidden',
  "reportCount" INTEGER NOT NULL DEFAULT 0,
  "rejectionReason" TEXT,
  "retentionUntil" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "media_runtime_config" (
  "key" TEXT NOT NULL DEFAULT 'uploads',
  "uploadsEnabled" BOOLEAN NOT NULL DEFAULT true,
  "imagesEnabled" BOOLEAN NOT NULL DEFAULT true,
  "videosEnabled" BOOLEAN NOT NULL DEFAULT false,
  "pdfEnabled" BOOLEAN NOT NULL DEFAULT false,
  "gifEnabled" BOOLEAN NOT NULL DEFAULT false,
  "maxImageBytes" INTEGER NOT NULL DEFAULT 6291456,
  "maxVideoBytes" INTEGER NOT NULL DEFAULT 83886080,
  "dailySystemBytes" BIGINT NOT NULL DEFAULT 21474836480,
  "dailySystemFiles" INTEGER NOT NULL DEFAULT 10000,
  "privateIncomingMaxBytes" BIGINT NOT NULL DEFAULT 53687091200,
  "publicStorageMaxBytes" BIGINT NOT NULL DEFAULT 107374182400,
  "newAccountDailyFiles" INTEGER NOT NULL DEFAULT 5,
  "updatedByAdminId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_runtime_config_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "media_metric_events" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "userId" TEXT,
  "ipHash" TEXT,
  "sessionId" TEXT,
  "value" INTEGER NOT NULL DEFAULT 1,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_metric_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "media_upload_sessions_pathname_key" ON "media_upload_sessions"("pathname");
CREATE INDEX "media_upload_sessions_userId_createdAt_idx" ON "media_upload_sessions"("userId", "createdAt");
CREATE INDEX "media_upload_sessions_status_updatedAt_idx" ON "media_upload_sessions"("status", "updatedAt");
CREATE INDEX "media_upload_sessions_expiresAt_status_idx" ON "media_upload_sessions"("expiresAt", "status");

CREATE UNIQUE INDEX "media_quota_ledger_reservationKey_key" ON "media_quota_ledger"("reservationKey");
CREATE UNIQUE INDEX "media_quota_ledger_sessionId_key" ON "media_quota_ledger"("sessionId");
CREATE INDEX "media_quota_ledger_userId_status_createdAt_idx" ON "media_quota_ledger"("userId", "status", "createdAt");
CREATE INDEX "media_quota_ledger_ipHash_status_createdAt_idx" ON "media_quota_ledger"("ipHash", "status", "createdAt");
CREATE INDEX "media_quota_ledger_status_createdAt_idx" ON "media_quota_ledger"("status", "createdAt");

CREATE UNIQUE INDEX "media_processing_jobs_sessionId_key" ON "media_processing_jobs"("sessionId");
CREATE INDEX "media_processing_jobs_status_runAt_createdAt_idx" ON "media_processing_jobs"("status", "runAt", "createdAt");
CREATE INDEX "media_processing_jobs_lockedAt_idx" ON "media_processing_jobs"("lockedAt");
CREATE INDEX "media_processing_jobs_userId_createdAt_idx" ON "media_processing_jobs"("userId", "createdAt");

CREATE UNIQUE INDEX "media_assets_uploadSessionId_key" ON "media_assets"("uploadSessionId");
CREATE UNIQUE INDEX "media_assets_pathname_key" ON "media_assets"("pathname");
CREATE INDEX "media_assets_ownerType_ownerId_idx" ON "media_assets"("ownerType", "ownerId");
CREATE INDEX "media_assets_uploaderUserId_createdAt_idx" ON "media_assets"("uploaderUserId", "createdAt");
CREATE INDEX "media_assets_reviewStatus_riskLevel_createdAt_idx" ON "media_assets"("reviewStatus", "riskLevel", "createdAt");
CREATE INDEX "media_assets_storageAccess_deletedAt_idx" ON "media_assets"("storageAccess", "deletedAt");
CREATE INDEX "media_assets_retentionUntil_idx" ON "media_assets"("retentionUntil");
CREATE INDEX "media_metric_events_name_createdAt_idx" ON "media_metric_events"("name", "createdAt");
CREATE INDEX "media_metric_events_userId_createdAt_idx" ON "media_metric_events"("userId", "createdAt");
CREATE INDEX "media_metric_events_ipHash_createdAt_idx" ON "media_metric_events"("ipHash", "createdAt");
CREATE INDEX "media_metric_events_sessionId_idx" ON "media_metric_events"("sessionId");

ALTER TABLE "media_upload_sessions"
  ADD CONSTRAINT "media_upload_sessions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "media_quota_ledger"
  ADD CONSTRAINT "media_quota_ledger_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "media_upload_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "media_quota_ledger"
  ADD CONSTRAINT "media_quota_ledger_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "media_processing_jobs"
  ADD CONSTRAINT "media_processing_jobs_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "media_upload_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "media_processing_jobs"
  ADD CONSTRAINT "media_processing_jobs_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "media_assets"
  ADD CONSTRAINT "media_assets_uploadSessionId_fkey"
  FOREIGN KEY ("uploadSessionId") REFERENCES "media_upload_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "media_assets"
  ADD CONSTRAINT "media_assets_uploaderUserId_fkey"
  FOREIGN KEY ("uploaderUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "media_metric_events"
  ADD CONSTRAINT "media_metric_events_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "media_runtime_config" ("key", "updatedAt")
VALUES ('uploads', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
