-- Durable, normalized storage for maintenance leases, queued jobs and cron
-- telemetry. This removes the high-frequency maintenance path from the generic
-- admin_records JSON store while keeping old records available for audit.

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

CREATE UNIQUE INDEX IF NOT EXISTS "maintenance_checkpoints_job_key"
  ON "maintenance_checkpoints"("job");
CREATE INDEX IF NOT EXISTS "maintenance_checkpoints_status_updatedAt_idx"
  ON "maintenance_checkpoints"("status", "updatedAt");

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

CREATE UNIQUE INDEX IF NOT EXISTS "background_jobs_dedupeKey_key"
  ON "background_jobs"("dedupeKey");
CREATE INDEX IF NOT EXISTS "background_jobs_status_runAt_priority_createdAt_idx"
  ON "background_jobs"("status", "runAt", "priority" DESC, "createdAt");
CREATE INDEX IF NOT EXISTS "background_jobs_type_status_runAt_idx"
  ON "background_jobs"("type", "status", "runAt");
CREATE INDEX IF NOT EXISTS "background_jobs_lockedAt_idx"
  ON "background_jobs"("lockedAt");

ALTER TABLE "background_jobs" DROP CONSTRAINT IF EXISTS "background_jobs_status_valid";
ALTER TABLE "background_jobs"
  ADD CONSTRAINT "background_jobs_status_valid"
  CHECK ("status" IN ('queued', 'running', 'completed', 'failed', 'canceled'));
ALTER TABLE "background_jobs" DROP CONSTRAINT IF EXISTS "background_jobs_attempts_valid";
ALTER TABLE "background_jobs"
  ADD CONSTRAINT "background_jobs_attempts_valid"
  CHECK ("attempts" >= 0 AND "maxAttempts" BETWEEN 1 AND 20);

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

CREATE INDEX IF NOT EXISTS "cron_runs_job_finishedAt_idx"
  ON "cron_runs"("job", "finishedAt" DESC);
CREATE INDEX IF NOT EXISTS "cron_runs_ok_finishedAt_idx"
  ON "cron_runs"("ok", "finishedAt" DESC);

-- Preserve the latest cursor positions from the old JSON checkpoint when it
-- exists. Invalid or missing values safely become null.
INSERT INTO "maintenance_checkpoints" (
  "id", "job", "status", "leaseId", "completedAt", "durationMs",
  "cursors", "taskResults", "errors", "metadata", "createdAt", "updatedAt"
)
SELECT
  'mcp_' || md5('daily-maintenance'),
  'daily-maintenance',
  CASE WHEN ar."status" IN ('idle','running','healthy','partial','budget-limited','failed')
       THEN ar."status" ELSE 'idle' END,
  NULLIF(ar."data"->>'leaseId', ''),
  CASE WHEN COALESCE(ar."data"->>'lastCompletedAt', '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
       THEN (ar."data"->>'lastCompletedAt')::timestamptz ELSE NULL END,
  CASE WHEN COALESCE(ar."data"->>'lastDurationMs', '') ~ '^[0-9]+$'
       THEN (ar."data"->>'lastDurationMs')::integer ELSE NULL END,
  jsonb_build_object(
    'campaignNearEndCursor', ar."data"->'campaignNearEndCursor',
    'campaignReconcileCursor', ar."data"->'campaignReconcileCursor',
    'mediaCursor', ar."data"->'mediaCursor'
  ),
  ar."data"->'lastTasks',
  ar."data"->'lastErrors',
  jsonb_build_object('migratedFromAdminRecord', true),
  ar."createdAt",
  ar."updatedAt"
FROM "admin_records" ar
WHERE ar."entity" = 'cronCheckpoints'
  AND ar."recordId" = 'daily-maintenance'
ON CONFLICT ("job") DO NOTHING;
