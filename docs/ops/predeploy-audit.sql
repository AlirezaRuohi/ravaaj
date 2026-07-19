-- Rawag pre-deployment integrity audit
-- Read-only. Every summary count should ideally be zero before validating the
-- new NOT VALID constraints. Detail queries are capped to keep the output sane.

-- 1) Payments must point to exactly one payable target.
SELECT 'payments_without_exactly_one_target' AS check_name, COUNT(*) AS problem_count
FROM payments
WHERE num_nonnulls("campaignId", "needId") <> 1;

SELECT id, "orderCode", status, "campaignId", "needId", metadata
FROM payments
WHERE num_nonnulls("campaignId", "needId") <> 1
ORDER BY "createdAt" DESC
LIMIT 100;

-- 2) Duplicate pending stop requests should already be collapsed by migration,
-- but this query is useful before deploy and for manual hotfix databases.
SELECT 'campaigns_with_duplicate_pending_stop_requests' AS check_name, COUNT(*) AS problem_count
FROM (
  SELECT "campaignId"
  FROM campaign_stop_requests
  WHERE status = 'pending'
  GROUP BY "campaignId"
  HAVING COUNT(*) > 1
) duplicates;

SELECT "campaignId", COUNT(*) AS pending_count, array_agg(id ORDER BY "createdAt" DESC) AS request_ids
FROM campaign_stop_requests
WHERE status = 'pending'
GROUP BY "campaignId"
HAVING COUNT(*) > 1
LIMIT 100;

-- 3) Reactions are authenticated-only and must not be anonymous.
SELECT 'anonymous_reactions' AS check_name, COUNT(*) AS problem_count
FROM reactions
WHERE "userId" IS NULL;

-- 4) Invalid free-form business states.
SELECT 'invalid_campaign_lifecycle_status' AS check_name, COUNT(*) AS problem_count
FROM campaigns
WHERE "lifecycleStatus" NOT IN ('draft','pending_review','scheduled','active','stop_requested','paused','successful','failed','ended','archived');

SELECT 'invalid_campaign_funding_model' AS check_name, COUNT(*) AS problem_count
FROM campaigns
WHERE "fundingModel" NOT IN ('all-or-nothing','keep-what-you-raise');

SELECT 'invalid_order_fulfillment_status' AS check_name, COUNT(*) AS problem_count
FROM campaign_orders
WHERE "fulfillmentStatus" NOT IN ('pending_preparation','ready_to_ship','shipped','delivered','returned','canceled','digital_ready','digital_delivered','service_scheduled','service_completed');

SELECT 'invalid_settlement_status' AS check_name, COUNT(*) AS problem_count
FROM campaign_settlements
WHERE status NOT IN ('pending','held','collecting','eligible','processing','settled','refunding','refunded','rejected');

SELECT 'invalid_stop_request_status' AS check_name, COUNT(*) AS problem_count
FROM campaign_stop_requests
WHERE status NOT IN ('pending','approved','rejected','canceled');

SELECT 'invalid_stop_refund_decision' AS check_name, COUNT(*) AS problem_count
FROM campaign_stop_requests
WHERE "refundDecision" NOT IN ('review','refund_all','settle_collected');

-- 5) Cross-field invariants.
SELECT 'payment_enabled_outside_active_campaign' AS check_name, COUNT(*) AS problem_count
FROM campaigns
WHERE "paymentEnabled" = TRUE AND "lifecycleStatus" <> 'active';

SELECT id, slug, "lifecycleStatus", "paymentEnabled", "endAt"
FROM campaigns
WHERE "paymentEnabled" = TRUE AND "lifecycleStatus" <> 'active'
LIMIT 100;

SELECT 'settled_without_external_reference' AS check_name, COUNT(*) AS problem_count
FROM campaign_settlements
WHERE status = 'settled'
  AND (
    "settledAt" IS NULL OR
    length(trim(COALESCE(metadata->>'reference', ''))) < 4
  );

SELECT 'approved_stop_without_final_financial_decision' AS check_name, COUNT(*) AS problem_count
FROM campaign_stop_requests
WHERE status = 'approved'
  AND "refundDecision" NOT IN ('refund_all','settle_collected');

-- 6) Approval rows must have a non-empty permission set and a coherent shape.
SELECT 'malformed_live_approval_rows' AS check_name, COUNT(*) AS problem_count
FROM admin_records
WHERE entity = 'approvals'
  AND NOT (
    status IN ('pending','executing','executed','rejected','expired','failed') AND
    jsonb_typeof(data) = 'object' AND
    data ? 'id' AND
    data ? 'actionKind' AND
    data ? 'targetEntity' AND
    data ? 'targetId' AND
    data ? 'requiredPermissions' AND
    jsonb_typeof(data->'requiredPermissions') = 'array' AND
    jsonb_array_length(data->'requiredPermissions') > 0 AND
    COALESCE(data->>'status', '') = status
  );

SELECT 'duplicate_live_approval_fingerprints' AS check_name, COUNT(*) AS problem_count
FROM (
  SELECT data->>'requestFingerprint'
  FROM admin_records
  WHERE entity = 'approvals'
    AND status IN ('pending','executing')
    AND COALESCE(data->>'requestFingerprint', '') <> ''
  GROUP BY data->>'requestFingerprint'
  HAVING COUNT(*) > 1
) duplicates;

-- 7) The same normalized real-world trace must never create two payments.
SELECT 'duplicate_external_payment_fingerprints' AS check_name, COUNT(*) AS problem_count
FROM (
  SELECT metadata->>'externalReferenceFingerprint'
  FROM payments
  WHERE COALESCE(metadata->>'externalReferenceFingerprint', '') <> ''
  GROUP BY metadata->>'externalReferenceFingerprint'
  HAVING COUNT(*) > 1
) duplicates;

SELECT metadata->>'externalReferenceFingerprint' AS fingerprint,
       COUNT(*) AS duplicate_count,
       array_agg(id ORDER BY "createdAt") AS payment_ids
FROM payments
WHERE COALESCE(metadata->>'externalReferenceFingerprint', '') <> ''
GROUP BY metadata->>'externalReferenceFingerprint'
HAVING COUNT(*) > 1
LIMIT 100;

-- 8) Campaign finance cache drift versus successful/refunded payments.
WITH payment_rollup AS (
  SELECT c.id AS campaign_id,
         COALESCE(SUM(GREATEST(p.amount - COALESCE(o."rewardShippingCost", 0), 0)) FILTER (WHERE p.status = 'success'), 0)::bigint AS expected_gross,
         COALESCE(SUM(COALESCE(o."rewardShippingCost", 0)) FILTER (WHERE p.status = 'success'), 0)::bigint AS expected_shipping,
         COUNT(DISTINCT COALESCE(p."userId", p.id)) FILTER (WHERE p.status = 'success')::bigint AS expected_supporters,
         COALESCE(SUM(GREATEST(p.amount - COALESCE(o."rewardShippingCost", 0), 0)) FILTER (WHERE p.status = 'refunded'), 0)::bigint AS expected_refunded,
         COALESCE(SUM(COALESCE(o."rewardShippingCost", 0)) FILTER (WHERE p.status = 'refunded'), 0)::bigint AS expected_refunded_shipping
  FROM campaigns c
  LEFT JOIN payments p ON p."campaignId" = c.id
  LEFT JOIN campaign_orders o ON o."paymentId" = p.id
  GROUP BY c.id
), expected AS (
  SELECT c.id,
         c.slug,
         c."lifecycleStatus",
         c."currentAmount",
         c."supporterCount",
         c."platformFeeAmount",
         c."creatorNetAmount",
         r.expected_gross,
         r.expected_shipping,
         r.expected_supporters,
         r.expected_refunded,
         r.expected_refunded_shipping,
         CASE WHEN c."lifecycleStatus" IN ('successful','ended')
              THEN ROUND(r.expected_gross * GREATEST(0, LEAST(100, c."feePercent")) / 100.0)::bigint
              ELSE 0 END AS expected_fee
  FROM campaigns c
  JOIN payment_rollup r ON r.campaign_id = c.id
)
SELECT 'campaign_financial_cache_drift' AS check_name, COUNT(*) AS problem_count
FROM expected e
LEFT JOIN campaign_settlements s ON s."campaignId" = e.id
WHERE e."currentAmount"::bigint <> e.expected_gross
   OR e."supporterCount"::bigint <> e.expected_supporters
   OR e."platformFeeAmount"::bigint <> e.expected_fee
   OR e."creatorNetAmount"::bigint <> (CASE WHEN e."lifecycleStatus" IN ('successful','ended') THEN e.expected_gross - e.expected_fee + e.expected_shipping ELSE 0 END)
   OR COALESCE(s."grossAmount", 0)::bigint <> e.expected_gross
   OR COALESCE(s."shippingAmount", 0)::bigint <> e.expected_shipping
   OR COALESCE(s."payoutAmount", 0)::bigint <> GREATEST(0, e.expected_gross - e.expected_fee + e.expected_shipping)
   OR COALESCE(s."refundedAmount", 0)::bigint <> e.expected_refunded
   OR COALESCE(s."refundedShippingAmount", 0)::bigint <> e.expected_refunded_shipping;

WITH payment_rollup AS (
  SELECT c.id AS campaign_id,
         COALESCE(SUM(GREATEST(p.amount - COALESCE(o."rewardShippingCost", 0), 0)) FILTER (WHERE p.status = 'success'), 0)::bigint AS expected_gross,
         COALESCE(SUM(COALESCE(o."rewardShippingCost", 0)) FILTER (WHERE p.status = 'success'), 0)::bigint AS expected_shipping,
         COUNT(DISTINCT COALESCE(p."userId", p.id)) FILTER (WHERE p.status = 'success')::bigint AS expected_supporters,
         COALESCE(SUM(GREATEST(p.amount - COALESCE(o."rewardShippingCost", 0), 0)) FILTER (WHERE p.status = 'refunded'), 0)::bigint AS expected_refunded,
         COALESCE(SUM(COALESCE(o."rewardShippingCost", 0)) FILTER (WHERE p.status = 'refunded'), 0)::bigint AS expected_refunded_shipping
  FROM campaigns c
  LEFT JOIN payments p ON p."campaignId" = c.id
  LEFT JOIN campaign_orders o ON o."paymentId" = p.id
  GROUP BY c.id
), expected AS (
  SELECT c.id, c.slug, c."lifecycleStatus", c."currentAmount", c."supporterCount",
         c."platformFeeAmount", c."creatorNetAmount", r.expected_gross,
         r.expected_shipping, r.expected_supporters, r.expected_refunded, r.expected_refunded_shipping,
         CASE WHEN c."lifecycleStatus" IN ('successful','ended')
              THEN ROUND(r.expected_gross * GREATEST(0, LEAST(100, c."feePercent")) / 100.0)::bigint
              ELSE 0 END AS expected_fee
  FROM campaigns c JOIN payment_rollup r ON r.campaign_id = c.id
)
SELECT e.*, s."grossAmount" AS settlement_gross, s."shippingAmount" AS settlement_shipping,
       s."payoutAmount" AS settlement_payout, s."refundedAmount" AS settlement_refunded,
       s."refundedShippingAmount" AS settlement_refunded_shipping
FROM expected e
LEFT JOIN campaign_settlements s ON s."campaignId" = e.id
WHERE e."currentAmount"::bigint <> e.expected_gross
   OR e."supporterCount"::bigint <> e.expected_supporters
   OR e."platformFeeAmount"::bigint <> e.expected_fee
   OR e."creatorNetAmount"::bigint <> (CASE WHEN e."lifecycleStatus" IN ('successful','ended') THEN e.expected_gross - e.expected_fee + e.expected_shipping ELSE 0 END)
   OR COALESCE(s."grossAmount", 0)::bigint <> e.expected_gross
   OR COALESCE(s."shippingAmount", 0)::bigint <> e.expected_shipping
   OR COALESCE(s."payoutAmount", 0)::bigint <> GREATEST(0, e.expected_gross - e.expected_fee + e.expected_shipping)
   OR COALESCE(s."refundedAmount", 0)::bigint <> e.expected_refunded
   OR COALESCE(s."refundedShippingAmount", 0)::bigint <> e.expected_refunded_shipping
ORDER BY e.slug
LIMIT 100;

-- 9) Reward reservation drift versus successful, non-canceled orders.
WITH expected AS (
  SELECT reward.id AS reward_id,
         COUNT(order_row.id) FILTER (
           WHERE payment.status = 'success'
             AND order_row."fulfillmentStatus" NOT IN ('canceled','returned')
         )::bigint AS expected_reserved
  FROM campaign_rewards reward
  LEFT JOIN campaign_orders order_row ON order_row."rewardId" = reward.id
  LEFT JOIN payments payment ON payment.id = order_row."paymentId"
  GROUP BY reward.id
)
SELECT 'reward_reservation_drift' AS check_name, COUNT(*) AS problem_count
FROM campaign_rewards reward
JOIN expected ON expected.reward_id = reward.id
WHERE reward."reservedCount"::bigint <> expected.expected_reserved;

SELECT reward.id, reward."campaignId", reward.title, reward.capacity,
       reward."reservedCount", expected.expected_reserved
FROM campaign_rewards reward
JOIN (
  SELECT reward.id AS reward_id,
         COUNT(order_row.id) FILTER (
           WHERE payment.status = 'success'
             AND order_row."fulfillmentStatus" NOT IN ('canceled','returned')
         )::bigint AS expected_reserved
  FROM campaign_rewards reward
  LEFT JOIN campaign_orders order_row ON order_row."rewardId" = reward.id
  LEFT JOIN payments payment ON payment.id = order_row."paymentId"
  GROUP BY reward.id
) expected ON expected.reward_id = reward.id
WHERE reward."reservedCount"::bigint <> expected.expected_reserved
LIMIT 100;

-- 10) Need collected amount drift.
WITH expected AS (
  SELECT need.id,
         COALESCE(SUM(payment.amount) FILTER (WHERE payment.status = 'success'), 0)::bigint AS expected_collected
  FROM needs need
  LEFT JOIN payments payment ON payment."needId" = need.id
  GROUP BY need.id
)
SELECT 'need_collected_amount_drift' AS check_name, COUNT(*) AS problem_count
FROM needs need
JOIN expected ON expected.id = need.id
WHERE need."collectedAmount"::bigint <> expected.expected_collected;
