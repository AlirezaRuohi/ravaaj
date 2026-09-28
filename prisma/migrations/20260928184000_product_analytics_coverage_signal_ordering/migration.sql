-- Preserve ordering and idempotency for product-analytics coverage incidents.
-- This migration is additive: existing incidents/stats/events are retained.
ALTER TABLE "product_analytics_coverage_incidents"
ADD COLUMN IF NOT EXISTS "lastProblemAt" TIMESTAMP(3);

UPDATE "product_analytics_coverage_incidents"
SET "lastProblemAt" = COALESCE(
  NULLIF("evidence"->>'lastProblemAt', '')::timestamp,
  "startUpperBoundAt",
  "startedAt"
)
WHERE "lastProblemAt" IS NULL;

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_incidents_scope_status_lastProblemAt_idx"
ON "product_analytics_coverage_incidents"("scope","status","lastProblemAt");

CREATE TABLE IF NOT EXISTS "product_analytics_coverage_problem_signals" (
  "id" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "incidentReason" TEXT NOT NULL,
  "sourceReason" TEXT NOT NULL,
  "signalKey" TEXT NOT NULL,
  "signalAt" TIMESTAMP(3) NOT NULL,
  "bucketAt" TIMESTAMP(3) NOT NULL,
  "statId" TEXT,
  "incidentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_coverage_problem_signals_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "product_analytics_coverage_problem_signals_signalKey_key"
ON "product_analytics_coverage_problem_signals"("signalKey");

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_problem_signals_scope_incidentReason_signalAt_idx"
ON "product_analytics_coverage_problem_signals"("scope","incidentReason","signalAt");

CREATE INDEX IF NOT EXISTS "product_analytics_coverage_problem_signals_incidentId_signalAt_idx"
ON "product_analytics_coverage_problem_signals"("incidentId","signalAt");

-- Seed one representative problem signal for existing incidents where enough
-- evidence exists. This does not invent missing historical signals.
INSERT INTO "product_analytics_coverage_problem_signals" (
  "id","scope","incidentReason","sourceReason","signalKey","signalAt",
  "bucketAt","statId","incidentId","createdAt"
)
SELECT
  'pa-cps-' || md5(i."id" || ':' || i."lastProblemAt"::text),
  i."scope",
  i."reason",
  COALESCE(i."evidence"->>'reason', i."reason"),
  'problem:' || i."scope" || ':' || i."reason" || ':' ||
    to_char(i."lastProblemAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS') || 'Z',
  i."lastProblemAt",
  date_trunc('minute', i."lastProblemAt")
    - make_interval(mins => (EXTRACT(MINUTE FROM i."lastProblemAt")::int % 5)),
  COALESCE(i."evidence"->>'statId', i."evidence"->>'firstStatId'),
  i."id",
  CURRENT_TIMESTAMP
FROM "product_analytics_coverage_incidents" i
WHERE i."lastProblemAt" IS NOT NULL
ON CONFLICT ("signalKey") DO NOTHING;
