-- Persist product-analytics collection gaps independently from the rolling
-- ingestion-health window. Additive only; no analytics/event data is removed.
CREATE TABLE IF NOT EXISTS "product_analytics_coverage_incidents" (
  "id" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'open',
  "startedAt" TIMESTAMP(3) NOT NULL,
  "startUpperBoundAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "startPrecision" TEXT NOT NULL,
  "endPrecision" TEXT,
  "certainty" TEXT NOT NULL DEFAULT 'high',
  "affectsCoverage" BOOLEAN NOT NULL DEFAULT TRUE,
  "source" TEXT NOT NULL,
  "sourceKey" TEXT NOT NULL,
  "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "evidence" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_coverage_incidents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "product_analytics_coverage_incidents_sourceKey_key"
ON "product_analytics_coverage_incidents"("sourceKey");

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_incidents_scope_status_startedAt_idx"
ON "product_analytics_coverage_incidents"("scope","status","startedAt");

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_incidents_scope_startedAt_endedAt_idx"
ON "product_analytics_coverage_incidents"("scope","startedAt","endedAt");

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_incidents_reason_startedAt_idx"
ON "product_analytics_coverage_incidents"("reason","startedAt");

-- Backfill explicit historical browser-ingestion incidents from the durable
-- five-minute stats. Ordering uses lastSeenAt (same semantic clock) so an
-- accepted signal at 10:01 followed by an error at 10:04 in the same bucket
-- cannot be misread as recovery. startedAt is the conservative bucket lower
-- bound; startUpperBoundAt preserves the latest possible start observed.
WITH ordered AS (
  SELECT
    s.*,
    SUM(CASE WHEN s."status"='accepted' THEN 1 ELSE 0 END)
      OVER (ORDER BY s."lastSeenAt" ASC, s."bucketAt" ASC, s."id" ASC) AS accepted_epoch
  FROM "product_analytics_ingestion_stats" s
),
problems AS (
  SELECT
    CASE
      WHEN "status"='error' THEN 'ingestion_error'
      WHEN "status"='ignored' AND "reason"='feature_disabled' THEN 'ingestion_disabled'
    END AS incident_reason,
    accepted_epoch,
    MIN("bucketAt") AS started_at,
    MIN("lastSeenAt") AS start_upper_bound_at,
    MAX("lastSeenAt") AS last_problem_at,
    MIN("id") AS first_stat_id,
    SUM("count")::bigint AS observed_count
  FROM ordered
  WHERE "status"='error'
     OR ("status"='ignored' AND "reason"='feature_disabled')
  GROUP BY
    CASE
      WHEN "status"='error' THEN 'ingestion_error'
      WHEN "status"='ignored' AND "reason"='feature_disabled' THEN 'ingestion_disabled'
    END,
    accepted_epoch
),
episodes AS (
  SELECT
    p.*,
    (
      SELECT MIN(a."lastSeenAt")
      FROM "product_analytics_ingestion_stats" a
      WHERE a."status"='accepted'
        AND a."lastSeenAt" > p.last_problem_at
    ) AS ended_at
  FROM problems p
)
INSERT INTO "product_analytics_coverage_incidents" (
  "id","scope","reason","status","startedAt","startUpperBoundAt","endedAt",
  "startPrecision","endPrecision","certainty","affectsCoverage","source",
  "sourceKey","detectedAt","resolvedAt","evidence","createdAt","updatedAt"
)
SELECT
  'pa-ci-' || md5(e.incident_reason || ':' || e.accepted_epoch::text || ':' || e.first_stat_id),
  'browser_events',
  e.incident_reason,
  CASE WHEN e.ended_at IS NULL THEN 'open' ELSE 'closed' END,
  e.started_at,
  e.start_upper_bound_at,
  e.ended_at,
  'bucket_5m',
  CASE WHEN e.ended_at IS NULL THEN NULL ELSE 'exact_signal' END,
  'high',
  TRUE,
  'ingestion_stat_backfill',
  'backfill:' || e.incident_reason || ':' || e.accepted_epoch::text || ':' || e.first_stat_id,
  e.start_upper_bound_at,
  e.ended_at,
  jsonb_build_object(
    'firstStatId', e.first_stat_id,
    'observedCount', e.observed_count,
    'lastProblemAt', e.last_problem_at,
    'backfilled', TRUE
  ),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM episodes e
ON CONFLICT ("sourceKey") DO NOTHING;
