-- Extend the existing moderated discussion model; preserve all existing rows.
ALTER TABLE "discussions" ADD COLUMN "articleId" TEXT;
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "discussions_articleId_moderationStatus_createdAt_id_idx" ON "discussions"("articleId", "moderationStatus", "createdAt", "id");
