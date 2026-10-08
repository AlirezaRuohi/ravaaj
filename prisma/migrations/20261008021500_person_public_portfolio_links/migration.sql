ALTER TABLE "user_public_profiles" ADD COLUMN IF NOT EXISTS "portfolioLinks" JSONB;

UPDATE "user_public_profiles"
SET "portfolioLinks" = CASE
  WHEN "portfolioUrl" IS NOT NULL AND BTRIM("portfolioUrl") <> ''
    THEN jsonb_build_array(jsonb_build_object('id', 'legacy', 'title', '', 'url', "portfolioUrl"))
  ELSE '[]'::jsonb
END
WHERE "portfolioLinks" IS NULL;
