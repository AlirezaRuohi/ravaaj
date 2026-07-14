-- Restore need/idea records that were persisted by older admin implementations
-- inside admin_records before the normalized needs table became authoritative.
-- The migration is idempotent and never deletes the legacy source rows.

UPDATE "needs"
SET "contentKind" = CASE
  WHEN lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
       OR COALESCE("stage", '') ILIKE '%ایده%'
    THEN 'idea'
  ELSE 'need'
END
WHERE "contentKind" IS DISTINCT FROM CASE
  WHEN lower(COALESCE("metadata"->>'contentKind', "metadata"->>'sourceKind', '')) = 'idea'
       OR COALESCE("stage", '') ILIKE '%ایده%'
    THEN 'idea'
  ELSE 'need'
END;

WITH legacy AS (
  SELECT
    ar."id" AS source_id,
    ar."recordId" AS source_record_id,
    ar."entity",
    ar."data",
    ar."status" AS stored_status,
    ar."riskLevel" AS stored_risk,
    ar."createdAt",
    ar."updatedAt",
    COALESCE(NULLIF(ar."data"->>'slug', ''), 'legacy-need-' || substr(md5(ar."id"), 1, 20)) AS desired_slug,
    COALESCE(NULLIF(ar."data"->>'title', ''), NULLIF(ar."data"->>'name', ''), NULLIF(ar."data"->>'subject', '')) AS title,
    COALESCE(NULLIF(ar."data"->>'description', ''), NULLIF(ar."data"->>'summary', ''), NULLIF(ar."data"->>'problem', ''), NULLIF(ar."data"->>'title', '')) AS description,
    CASE
      WHEN COALESCE(ar."data"->>'status', ar."status", '') IN ('draft','pending_review','needs_edit','approved','published','paused','rejected','removed')
        THEN COALESCE(ar."data"->>'status', ar."status")::"ReviewStatus"
      ELSE 'pending_review'::"ReviewStatus"
    END AS normalized_status,
    CASE
      WHEN COALESCE(ar."data"->>'riskLevel', ar."riskLevel", '') IN ('low','medium','high','critical')
        THEN COALESCE(ar."data"->>'riskLevel', ar."riskLevel")::"RiskLevel"
      ELSE 'low'::"RiskLevel"
    END AS normalized_risk,
    CASE
      WHEN ar."entity" = 'ideas'
        OR lower(COALESCE(ar."data"->>'contentKind', ar."data"->>'sourceKind', '')) = 'idea'
        THEN 'idea'
      ELSE 'need'
    END AS content_kind,
    COALESCE(NULLIF(ar."data"->>'authorUserId', ''), NULLIF(ar."data"->>'ownerId', ''), NULLIF(ar."data"->>'userId', '')) AS requested_owner_id,
    COALESCE(NULLIF(ar."data"->>'authorPhone', ''), NULLIF(ar."data"->>'ownerPhone', ''), NULLIF(ar."data"->>'phone', '')) AS requested_owner_phone,
    COALESCE(NULLIF(ar."data"->>'authorEmail', ''), NULLIF(ar."data"->>'ownerEmail', ''), NULLIF(ar."data"->>'email', '')) AS requested_owner_email
  FROM "admin_records" ar
  WHERE ar."entity" IN ('needs', 'ideas')
), prepared AS (
  SELECT
    'legacy_need_' || md5(source_id) AS id,
    desired_slug,
    title,
    description,
    NULLIF(data->>'category', '') AS category,
    NULLIF(COALESCE(data->>'audience', data->>'targetAudience'), '') AS audience,
    normalized_status,
    normalized_risk,
    content_kind,
    NULLIF(data->>'stage', '') AS stage,
    NULLIF(data->>'problem', '') AS problem,
    NULLIF(data->>'solution', '') AS solution,
    NULLIF(data->>'demoUrl', '') AS demo_url,
    CASE WHEN COALESCE(data->>'readinessScore', '') ~ '^\d+$' THEN (data->>'readinessScore')::integer ELSE NULL END AS readiness_score,
    (
      SELECT u."id"
      FROM "users" u
      WHERE (requested_owner_id IS NOT NULL AND u."id" = requested_owner_id)
         OR (requested_owner_phone IS NOT NULL AND u."phone" = requested_owner_phone)
         OR (requested_owner_email IS NOT NULL AND lower(u."email") = lower(requested_owner_email))
      ORDER BY CASE WHEN u."id" = requested_owner_id THEN 0 WHEN u."phone" = requested_owner_phone THEN 1 ELSE 2 END
      LIMIT 1
    ) AS author_user_id,
    CASE WHEN COALESCE(data->>'wantsCount', '') ~ '^\d+$' THEN (data->>'wantsCount')::integer ELSE 0 END AS wants_count,
    CASE WHEN COALESCE(data->>'testersCount', '') ~ '^\d+$' THEN (data->>'testersCount')::integer ELSE 0 END AS testers_count,
    CASE WHEN COALESCE(data->>'willingToPayCount', '') ~ '^\d+$' THEN (data->>'willingToPayCount')::integer ELSE 0 END AS willing_to_pay_count,
    CASE WHEN COALESCE(data->>'followerCount', '') ~ '^\d+$' THEN (data->>'followerCount')::integer ELSE 0 END AS follower_count,
    CASE WHEN COALESCE(data->>'commentCount', '') ~ '^\d+$' THEN (data->>'commentCount')::integer ELSE 0 END AS comment_count,
    CASE WHEN COALESCE(data->>'collectedAmount', '') ~ '^\d+$' THEN (data->>'collectedAmount')::integer ELSE 0 END AS collected_amount,
    data || jsonb_build_object(
      'legacyAdminRecordId', source_id,
      'legacyRecordId', source_record_id,
      'contentKind', content_kind,
      'restoredAt', CURRENT_TIMESTAMP
    ) AS metadata,
    CASE WHEN normalized_status IN ('approved'::"ReviewStatus", 'published'::"ReviewStatus") THEN COALESCE("updatedAt", "createdAt") ELSE NULL END AS published_at,
    "createdAt" AS created_at,
    "updatedAt" AS updated_at
  FROM legacy
  WHERE title IS NOT NULL AND description IS NOT NULL
)
INSERT INTO "needs" (
  "id", "slug", "title", "description", "category", "audience", "status", "riskLevel", "contentKind",
  "stage", "problem", "solution", "demoUrl", "readinessScore", "authorUserId",
  "wantsCount", "testersCount", "willingToPayCount", "followerCount", "commentCount", "collectedAmount",
  "metadata", "publishedAt", "createdAt", "updatedAt"
)
SELECT
  p.id,
  CASE
    WHEN EXISTS (SELECT 1 FROM "needs" n WHERE n."slug" = p.desired_slug)
      OR (SELECT count(*) FROM prepared p2 WHERE p2.desired_slug = p.desired_slug) > 1
      THEN p.desired_slug || '-' || substr(md5(p.id), 1, 8)
    ELSE p.desired_slug
  END,
  p.title,
  p.description,
  p.category,
  p.audience,
  p.normalized_status,
  p.normalized_risk,
  p.content_kind,
  p.stage,
  p.problem,
  p.solution,
  p.demo_url,
  p.readiness_score,
  p.author_user_id,
  GREATEST(0, p.wants_count),
  GREATEST(0, p.testers_count),
  GREATEST(0, p.willing_to_pay_count),
  GREATEST(0, p.follower_count),
  GREATEST(0, p.comment_count),
  GREATEST(0, p.collected_amount),
  p.metadata,
  p.published_at,
  p.created_at,
  p.updated_at
FROM prepared p
WHERE NOT EXISTS (
  SELECT 1
  FROM "needs" n
  WHERE n."id" = p.id
     OR n."metadata"->>'legacyAdminRecordId' = p.metadata->>'legacyAdminRecordId'
)
ON CONFLICT DO NOTHING;

-- Older approved rows sometimes had no publishedAt because publication was only
-- encoded in status. Keep both representations consistent for admin/detail UIs.
UPDATE "needs"
SET "publishedAt" = COALESCE("publishedAt", "updatedAt", "createdAt")
WHERE "status" IN ('approved', 'published')
  AND "publishedAt" IS NULL;
