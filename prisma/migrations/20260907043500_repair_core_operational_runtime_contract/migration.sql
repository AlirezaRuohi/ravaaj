-- Repair additive operational schema drift observed in Production.
-- This migration is intentionally idempotent: it restores missing runtime
-- contracts without deleting user data or rewriting existing rows.

ALTER TABLE "campaigns"
  ADD COLUMN IF NOT EXISTS "platformFeeBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "feePolicyVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "feeAcceptedAt" TIMESTAMP(3);

UPDATE "campaigns"
SET "platformFeeBps" = ROUND(COALESCE("feePercent", 0) * 100)::INTEGER
WHERE COALESCE("platformFeeBps", 0) = 0
  AND COALESCE("feePercent", 0) <> 0;

CREATE TABLE IF NOT EXISTS "maintenance_checkpoints" (
  "id" TEXT NOT NULL,
  "job" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'idle',
  "leaseId" TEXT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "durationMs" INTEGER,
  "cursors" JSONB,
  "taskResults" JSONB,
  "errors" JSONB,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "maintenance_checkpoints_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "job" TEXT;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'idle';
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "leaseId" TEXT;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "durationMs" INTEGER;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "cursors" JSONB;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "taskResults" JSONB;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "errors" JSONB;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "maintenance_checkpoints" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "maintenance_checkpoints_job_key" ON "maintenance_checkpoints"("job");
CREATE INDEX IF NOT EXISTS "maintenance_checkpoints_status_updatedAt_idx" ON "maintenance_checkpoints"("status", "updatedAt");

CREATE TABLE IF NOT EXISTS "background_jobs" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "dedupeKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "payload" JSONB NOT NULL,
  "priority" INTEGER NOT NULL DEFAULT 0,
  "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "lockedAt" TIMESTAMP(3),
  "lockedBy" TEXT,
  "startedAt" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "result" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "type" TEXT;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "dedupeKey" TEXT;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'queued';
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "payload" JSONB;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "priority" INTEGER DEFAULT 0;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "runAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "attempts" INTEGER DEFAULT 0;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "maxAttempts" INTEGER DEFAULT 3;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP(3);
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "lockedBy" TEXT;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP(3);
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "lastError" TEXT;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "result" JSONB;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "background_jobs" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "background_jobs_dedupeKey_key" ON "background_jobs"("dedupeKey");
CREATE INDEX IF NOT EXISTS "background_jobs_status_runAt_priority_createdAt_idx" ON "background_jobs"("status", "runAt", "priority", "createdAt");
CREATE INDEX IF NOT EXISTS "background_jobs_type_status_runAt_idx" ON "background_jobs"("type", "status", "runAt");
CREATE INDEX IF NOT EXISTS "background_jobs_lockedAt_idx" ON "background_jobs"("lockedAt");

CREATE TABLE IF NOT EXISTS "cron_runs" (
  "id" TEXT NOT NULL,
  "job" TEXT NOT NULL,
  "ok" BOOLEAN NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "finishedAt" TIMESTAMP(3) NOT NULL,
  "durationMs" INTEGER NOT NULL,
  "result" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cron_runs_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "job" TEXT;
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "ok" BOOLEAN;
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP(3);
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "durationMs" INTEGER;
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "result" JSONB;
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "error" TEXT;
ALTER TABLE "cron_runs" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS "cron_runs_job_finishedAt_idx" ON "cron_runs"("job", "finishedAt");
CREATE INDEX IF NOT EXISTS "cron_runs_ok_finishedAt_idx" ON "cron_runs"("ok", "finishedAt");

CREATE TABLE IF NOT EXISTS "media_upload_sessions" (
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "uploadedAt" TIMESTAMP(3),
  "queuedAt" TIMESTAMP(3),
  "processingAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "rejectedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  CONSTRAINT "media_upload_sessions_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "pathname" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "originalName" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "expectedBytes" INTEGER;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'reserved';
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "blobUrl" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "blobContentType" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "result" JSONB;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "errorCode" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "errorMessage" TEXT;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "uploadedAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "queuedAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "processingAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "rejectedAt" TIMESTAMP(3);
ALTER TABLE "media_upload_sessions" ADD COLUMN IF NOT EXISTS "failedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "media_upload_sessions_pathname_key" ON "media_upload_sessions"("pathname");
CREATE INDEX IF NOT EXISTS "media_upload_sessions_userId_createdAt_idx" ON "media_upload_sessions"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "media_upload_sessions_status_updatedAt_idx" ON "media_upload_sessions"("status", "updatedAt");
CREATE INDEX IF NOT EXISTS "media_upload_sessions_expiresAt_status_idx" ON "media_upload_sessions"("expiresAt", "status");

CREATE TABLE IF NOT EXISTS "media_quota_ledger" (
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_quota_ledger_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "reservationKey" TEXT;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "sessionId" TEXT;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "ipHash" TEXT;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "reservedBytes" INTEGER;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "committedBytes" INTEGER DEFAULT 0;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'reserved';
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "committedAt" TIMESTAMP(3);
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "releasedAt" TIMESTAMP(3);
ALTER TABLE "media_quota_ledger" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "media_quota_ledger_reservationKey_key" ON "media_quota_ledger"("reservationKey");
CREATE UNIQUE INDEX IF NOT EXISTS "media_quota_ledger_sessionId_key" ON "media_quota_ledger"("sessionId");
CREATE INDEX IF NOT EXISTS "media_quota_ledger_userId_status_createdAt_idx" ON "media_quota_ledger"("userId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "media_quota_ledger_ipHash_status_createdAt_idx" ON "media_quota_ledger"("ipHash", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "media_quota_ledger_status_createdAt_idx" ON "media_quota_ledger"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "media_processing_jobs" (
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_processing_jobs_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "sessionId" TEXT;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'queued';
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "attempts" INTEGER DEFAULT 0;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "maxAttempts" INTEGER DEFAULT 3;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "runAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP(3);
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "lockedBy" TEXT;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3);
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP(3);
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "durationMs" INTEGER;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "lastError" TEXT;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "result" JSONB;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_processing_jobs" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "media_processing_jobs_sessionId_key" ON "media_processing_jobs"("sessionId");
CREATE INDEX IF NOT EXISTS "media_processing_jobs_status_runAt_createdAt_idx" ON "media_processing_jobs"("status", "runAt", "createdAt");
CREATE INDEX IF NOT EXISTS "media_processing_jobs_lockedAt_idx" ON "media_processing_jobs"("lockedAt");
CREATE INDEX IF NOT EXISTS "media_processing_jobs_userId_createdAt_idx" ON "media_processing_jobs"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "media_assets" (
  "id" TEXT NOT NULL,
  "uploadSessionId" TEXT,
  "uploaderUserId" TEXT,
  "workspaceId" TEXT,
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "uploadSessionId" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "uploaderUserId" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "workspaceId" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "ownerType" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "ownerId" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "assetType" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "usageContext" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "storageProvider" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "storageAccess" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "pathname" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "url" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "publicUrl" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "posterUrl" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "originalName" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "storedName" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "size" INTEGER;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "sourceSize" INTEGER;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "sha256" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "width" INTEGER;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "height" INTEGER;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "durationSeconds" DOUBLE PRECISION;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'pending_review';
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "reviewStatus" TEXT DEFAULT 'pending_review';
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "riskLevel" TEXT DEFAULT 'low';
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "publicVisibility" TEXT DEFAULT 'hidden';
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "reportCount" INTEGER DEFAULT 0;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "retentionUntil" TIMESTAMP(3);
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_assets" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "media_assets_uploadSessionId_key" ON "media_assets"("uploadSessionId");
CREATE UNIQUE INDEX IF NOT EXISTS "media_assets_pathname_key" ON "media_assets"("pathname");
CREATE INDEX IF NOT EXISTS "media_assets_ownerType_ownerId_idx" ON "media_assets"("ownerType", "ownerId");
CREATE INDEX IF NOT EXISTS "media_assets_workspaceId_createdAt_idx" ON "media_assets"("workspaceId", "createdAt");
CREATE INDEX IF NOT EXISTS "media_assets_uploaderUserId_createdAt_idx" ON "media_assets"("uploaderUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "media_assets_reviewStatus_riskLevel_createdAt_idx" ON "media_assets"("reviewStatus", "riskLevel", "createdAt");
CREATE INDEX IF NOT EXISTS "media_assets_storageAccess_deletedAt_idx" ON "media_assets"("storageAccess", "deletedAt");
CREATE INDEX IF NOT EXISTS "media_assets_retentionUntil_idx" ON "media_assets"("retentionUntil");

CREATE TABLE IF NOT EXISTS "media_runtime_config" (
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
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_runtime_config_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "uploadsEnabled" BOOLEAN DEFAULT true;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "imagesEnabled" BOOLEAN DEFAULT true;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "videosEnabled" BOOLEAN DEFAULT false;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "pdfEnabled" BOOLEAN DEFAULT false;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "gifEnabled" BOOLEAN DEFAULT false;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "maxImageBytes" INTEGER DEFAULT 6291456;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "maxVideoBytes" INTEGER DEFAULT 83886080;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "dailySystemBytes" BIGINT DEFAULT 21474836480;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "dailySystemFiles" INTEGER DEFAULT 10000;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "privateIncomingMaxBytes" BIGINT DEFAULT 53687091200;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "publicStorageMaxBytes" BIGINT DEFAULT 107374182400;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "newAccountDailyFiles" INTEGER DEFAULT 5;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "updatedByAdminId" TEXT;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "media_runtime_config" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
INSERT INTO "media_runtime_config" ("key", "updatedAt") VALUES ('uploads', CURRENT_TIMESTAMP) ON CONFLICT ("key") DO NOTHING;

CREATE TABLE IF NOT EXISTS "media_metric_events" (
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
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "name" TEXT;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "ipHash" TEXT;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "sessionId" TEXT;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "value" INTEGER DEFAULT 1;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "media_metric_events" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS "media_metric_events_name_createdAt_idx" ON "media_metric_events"("name", "createdAt");
CREATE INDEX IF NOT EXISTS "media_metric_events_userId_createdAt_idx" ON "media_metric_events"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "media_metric_events_ipHash_createdAt_idx" ON "media_metric_events"("ipHash", "createdAt");
CREATE INDEX IF NOT EXISTS "media_metric_events_sessionId_idx" ON "media_metric_events"("sessionId");

DO $$
BEGIN
  IF to_regclass(current_schema() || '.users') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_upload_sessions_userId_fkey') THEN
      ALTER TABLE "media_upload_sessions" ADD CONSTRAINT "media_upload_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_quota_ledger_userId_fkey') THEN
      ALTER TABLE "media_quota_ledger" ADD CONSTRAINT "media_quota_ledger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_processing_jobs_userId_fkey') THEN
      ALTER TABLE "media_processing_jobs" ADD CONSTRAINT "media_processing_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_assets_uploaderUserId_fkey') THEN
      ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaderUserId_fkey" FOREIGN KEY ("uploaderUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_metric_events_userId_fkey') THEN
      ALTER TABLE "media_metric_events" ADD CONSTRAINT "media_metric_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_quota_ledger_sessionId_fkey') THEN
    ALTER TABLE "media_quota_ledger" ADD CONSTRAINT "media_quota_ledger_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "media_upload_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_processing_jobs_sessionId_fkey') THEN
    ALTER TABLE "media_processing_jobs" ADD CONSTRAINT "media_processing_jobs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "media_upload_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_assets_uploadSessionId_fkey') THEN
    ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploadSessionId_fkey" FOREIGN KEY ("uploadSessionId") REFERENCES "media_upload_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
  END IF;
  IF to_regclass(current_schema() || '.workspaces') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'media_assets_workspaceId_fkey') THEN
    ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
  END IF;
END $$;
