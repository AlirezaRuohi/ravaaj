-- Persist the exact state that must be restored when a creator stop request is rejected.
ALTER TABLE "campaign_stop_requests"
  ADD COLUMN IF NOT EXISTS "previousLifecycleStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "previousPaymentEnabled" BOOLEAN;

-- Existing pending requests predate the snapshot columns. Preserve the safest
-- behaviour: leave them paused unless an explicit active snapshot exists.
UPDATE "campaign_stop_requests"
SET "previousLifecycleStatus" = COALESCE("previousLifecycleStatus", 'paused'),
    "previousPaymentEnabled" = COALESCE("previousPaymentEnabled", false)
WHERE "status" = 'pending';

-- Collapse historical duplicate pending requests before adding the unique
-- guard. The newest request remains pending and older duplicates are canceled
-- with an explicit migration note so no request disappears silently.
WITH ranked AS (
  SELECT "id",
         row_number() OVER (
           PARTITION BY "campaignId"
           ORDER BY "createdAt" DESC, "id" DESC
         ) AS position
  FROM "campaign_stop_requests"
  WHERE "status" = 'pending'
)
UPDATE "campaign_stop_requests" AS request
SET "status" = 'canceled',
    "adminNote" = COALESCE(request."adminNote", 'Canceled by invariant migration: duplicate pending stop request'),
    "reviewedAt" = COALESCE(request."reviewedAt", NOW())
FROM ranked
WHERE request."id" = ranked."id"
  AND ranked.position > 1;

-- One pending stop request per campaign. The partial unique index also protects
-- direct SQL and concurrent requests from different serverless instances.
CREATE UNIQUE INDEX IF NOT EXISTS "campaign_stop_requests_one_pending_per_campaign"
  ON "campaign_stop_requests"("campaignId")
  WHERE "status" = 'pending';

-- Reactions are authenticated-only in the application. Remove legacy anonymous
-- rows before making the database relation non-nullable and cascade-safe.
DELETE FROM "reactions" WHERE "userId" IS NULL;
ALTER TABLE "reactions" ALTER COLUMN "userId" SET NOT NULL;
ALTER TABLE "reactions" DROP CONSTRAINT IF EXISTS "reactions_userId_fkey";
ALTER TABLE "reactions"
  ADD CONSTRAINT "reactions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Recover target relations for old rows that stored only entityKind/entitySlug
-- in metadata. If both relations somehow exist, campaign is the historical
-- source of truth because campaign checkout always took precedence.
UPDATE "payments" AS payment
SET "needId" = NULL
WHERE payment."campaignId" IS NOT NULL
  AND payment."needId" IS NOT NULL;

UPDATE "payments" AS payment
SET "campaignId" = campaign."id"
FROM "campaigns" AS campaign
WHERE payment."campaignId" IS NULL
  AND payment."needId" IS NULL
  AND payment."metadata"->>'entityKind' = 'campaign'
  AND campaign."slug" = payment."metadata"->>'entitySlug';

UPDATE "payments" AS payment
SET "needId" = need."id"
FROM "needs" AS need
WHERE payment."campaignId" IS NULL
  AND payment."needId" IS NULL
  AND payment."metadata"->>'entityKind' = 'need'
  AND need."slug" = payment."metadata"->>'entitySlug';

-- Every new/updated payment must target exactly one payable entity. The
-- constraint is installed NOT VALID so a legacy unresolved row cannot block the
-- deployment itself; run the supplied preflight, repair any rows it reports,
-- then VALIDATE the constraint in a controlled maintenance window.
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_single_payable_target";
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_single_payable_target"
  CHECK (num_nonnulls("campaignId", "needId") = 1) NOT VALID;

-- Financial history must keep its payable target. Soft-delete is used for
-- campaigns/needs, so hard deletion should be restricted instead of silently
-- nulling the relation and producing an orphan payment.
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_campaignId_fkey";
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_campaignId_fkey"
  FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_needId_fkey";
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_needId_fkey"
  FOREIGN KEY ("needId") REFERENCES "needs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Business-state constraints are deliberately NOT VALID so deployment is not
-- blocked by old archived data, while all future writes are protected.
ALTER TABLE "campaigns"
  ADD CONSTRAINT "campaigns_lifecycle_status_valid"
  CHECK ("lifecycleStatus" IN ('draft','pending_review','scheduled','active','stop_requested','paused','successful','failed','ended','archived')) NOT VALID;
ALTER TABLE "campaigns"
  ADD CONSTRAINT "campaigns_funding_model_valid"
  CHECK ("fundingModel" IN ('all-or-nothing','keep-what-you-raise')) NOT VALID;
ALTER TABLE "campaign_orders"
  ADD CONSTRAINT "campaign_orders_fulfillment_status_valid"
  CHECK ("fulfillmentStatus" IN ('pending_preparation','ready_to_ship','shipped','delivered','returned','canceled','digital_ready','digital_delivered','service_scheduled','service_completed')) NOT VALID;
ALTER TABLE "campaign_settlements"
  ADD CONSTRAINT "campaign_settlements_status_valid"
  CHECK ("status" IN ('pending','held','collecting','eligible','processing','settled','refunding','refunded','rejected')) NOT VALID;
ALTER TABLE "campaign_stop_requests"
  ADD CONSTRAINT "campaign_stop_requests_status_valid"
  CHECK ("status" IN ('pending','approved','rejected','canceled')) NOT VALID;
ALTER TABLE "campaign_stop_requests"
  ADD CONSTRAINT "campaign_stop_requests_refund_decision_valid"
  CHECK ("refundDecision" IN ('review','refund_all','settle_collected')) NOT VALID;

-- Cross-field invariants prevent technically valid strings from forming an
-- impossible business state on future writes.
ALTER TABLE "campaigns"
  ADD CONSTRAINT "campaigns_payment_only_when_active"
  CHECK (NOT "paymentEnabled" OR "lifecycleStatus" = 'active') NOT VALID;
ALTER TABLE "campaign_settlements"
  ADD CONSTRAINT "campaign_settlements_settled_requires_reference"
  CHECK (
    "status" <> 'settled' OR (
      "settledAt" IS NOT NULL AND
      length(trim(COALESCE("metadata"->>'reference', ''))) >= 4
    )
  ) NOT VALID;
ALTER TABLE "campaign_stop_requests"
  ADD CONSTRAINT "campaign_stop_requests_approved_has_final_financial_decision"
  CHECK ("status" <> 'approved' OR "refundDecision" IN ('refund_all','settle_collected')) NOT VALID;

-- Generic operational rows remain for the long tail, but the highest-risk
-- approval records now have database-level shape/status guarantees and useful
-- indexes. This prevents malformed JSON from silently becoming executable.
ALTER TABLE "admin_records"
  ADD CONSTRAINT "admin_records_approval_shape_valid"
  CHECK (
    "entity" <> 'approvals' OR (
      "status" IN ('pending','executing','executed','rejected','expired','failed') AND
      jsonb_typeof("data") = 'object' AND
      "data" ? 'id' AND
      "data" ? 'actionKind' AND
      "data" ? 'targetEntity' AND
      "data" ? 'targetId' AND
      "data" ? 'requiredPermissions' AND
      jsonb_typeof("data"->'requiredPermissions') = 'array' AND
      jsonb_array_length("data"->'requiredPermissions') > 0 AND
      COALESCE("data"->>'status', '') = "status"
    )
  ) NOT VALID;
-- Exact retries of the same approval request must collapse to one live row,
-- while different payload fingerprints for the same target remain reviewable.
-- Clean up historical duplicates first so the deployment cannot fail halfway
-- through index creation. An executing row wins over pending rows; otherwise the
-- newest request wins and older copies become explicitly expired.
WITH ranked_approvals AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY data->>'requestFingerprint'
           ORDER BY CASE WHEN status = 'executing' THEN 0 ELSE 1 END,
                    "updatedAt" DESC, id DESC
         ) AS position
  FROM admin_records
  WHERE entity = 'approvals'
    AND status IN ('pending', 'executing')
    AND COALESCE(data->>'requestFingerprint', '') <> ''
)
UPDATE admin_records AS approval
SET status = 'expired',
    data = jsonb_set(
      jsonb_set(approval.data, '{status}', '"expired"'::jsonb, true),
      '{failureReason}', '"deduplicated_by_invariant_migration"'::jsonb, true
    ),
    "updatedAt" = NOW()
FROM ranked_approvals
WHERE approval.id = ranked_approvals.id
  AND ranked_approvals.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "admin_records_live_approval_fingerprint_unique"
  ON "admin_records" (("data"->>'requestFingerprint'))
  WHERE "entity" = 'approvals'
    AND "status" IN ('pending', 'executing')
    AND COALESCE("data"->>'requestFingerprint', '') <> '';

CREATE INDEX IF NOT EXISTS "admin_records_entity_status_updated_idx"
  ON "admin_records"("entity", "status", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "admin_records_data_gin_idx"
  ON "admin_records" USING GIN ("data" jsonb_path_ops);

-- A real bank/card trace may be submitted again when an approval or network
-- response is retried. The application stores a canonical target-aware hash in
-- metadata and this index provides the final database-level idempotency guard.
CREATE UNIQUE INDEX IF NOT EXISTS "payments_external_reference_fingerprint_unique"
  ON "payments" (("metadata"->>'externalReferenceFingerprint'))
  WHERE COALESCE("metadata"->>'externalReferenceFingerprint', '') <> '';
