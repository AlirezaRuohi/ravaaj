-- Campaign/payment amounts in the application are stored and displayed in toman.
ALTER TABLE "payments" ALTER COLUMN "currency" SET DEFAULT 'IRT';
UPDATE "payments" SET "currency" = 'IRT' WHERE "currency" = 'IRR';

-- Normalize legacy gallery/video metadata into campaign_media so owners can
-- edit and remove every public media item through the same API.
INSERT INTO "campaign_media" (
  "id", "campaignId", "type", "url", "posterUrl", "title", "alt",
  "sortOrder", "createdAt", "updatedAt"
)
SELECT
  'cmd_' || md5(c."id" || ':gallery:' || g.ordinality::text),
  c."id",
  CASE WHEN g.value->>'type' = 'video' THEN 'video' ELSE 'image' END,
  COALESCE(NULLIF(g.value->>'src', ''), NULLIF(g.value->>'url', ''), NULLIF(g.value->>'publicUrl', '')),
  COALESCE(NULLIF(g.value->>'poster', ''), NULLIF(g.value->>'posterUrl', '')),
  NULLIF(g.value->>'title', ''),
  COALESCE(NULLIF(g.value->>'alt', ''), NULLIF(g.value->>'altText', '')),
  g.ordinality::integer - 1,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "campaigns" c
CROSS JOIN LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(c."metadata"->'gallery') = 'array' THEN c."metadata"->'gallery'
    ELSE '[]'::jsonb
  END
) WITH ORDINALITY AS g(value, ordinality)
WHERE COALESCE(NULLIF(g.value->>'src', ''), NULLIF(g.value->>'url', ''), NULLIF(g.value->>'publicUrl', '')) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "campaign_media" media
    WHERE media."campaignId" = c."id"
      AND media."url" = COALESCE(NULLIF(g.value->>'src', ''), NULLIF(g.value->>'url', ''), NULLIF(g.value->>'publicUrl', ''))
  );

INSERT INTO "campaign_media" (
  "id", "campaignId", "type", "url", "posterUrl", "title", "alt",
  "sortOrder", "createdAt", "updatedAt"
)
SELECT
  'cmd_' || md5(c."id" || ':intro-video'),
  c."id",
  'video',
  c."metadata"->>'videoUrl',
  NULLIF(c."metadata"->>'videoPosterUrl', ''),
  'ویدیو معرفی',
  'ویدیو معرفی همراهی',
  COALESCE((SELECT MAX(media."sortOrder") + 1 FROM "campaign_media" media WHERE media."campaignId" = c."id"), 0),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "campaigns" c
WHERE NULLIF(c."metadata"->>'videoUrl', '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "campaign_media" media
    WHERE media."campaignId" = c."id" AND media."url" = c."metadata"->>'videoUrl'
  );

