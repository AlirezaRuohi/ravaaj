-- Article analytics — first-party, deduplicated daily visit receipts.
-- No raw IP address, referral URL, personal identifier or User-Agent is persisted.
CREATE TABLE "article_analytics_visits" (
  "id" TEXT NOT NULL,
  "articleId" TEXT NOT NULL,
  "visitorHash" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "referrerSource" TEXT NOT NULL DEFAULT 'direct',
  "referrerHost" TEXT NOT NULL DEFAULT '',
  "maxScrollDepth" INTEGER NOT NULL DEFAULT 0,
  "engagedSeconds" INTEGER NOT NULL DEFAULT 0,
  "reachedEnd" BOOLEAN NOT NULL DEFAULT false,
  "internalClicks" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "article_analytics_visits_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "article_analytics_visits_articleId_visitorHash_day_key" ON "article_analytics_visits"("articleId","visitorHash","day");
CREATE INDEX "article_analytics_visits_articleId_firstSeenAt_idx" ON "article_analytics_visits"("articleId","firstSeenAt");
CREATE INDEX "article_analytics_visits_articleId_day_idx" ON "article_analytics_visits"("articleId","day");
CREATE INDEX "article_analytics_visits_firstSeenAt_idx" ON "article_analytics_visits"("firstSeenAt");
ALTER TABLE "article_analytics_visits"
  ADD CONSTRAINT "article_analytics_visits_articleId_fkey"
  FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Read/write only through server authorization checks; no direct anon or authenticated RLS grants.
ALTER TABLE "article_analytics_visits" ENABLE ROW LEVEL SECURITY;
DO $article_analytics_roles$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "article_analytics_visits" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "article_analytics_visits" FROM authenticated;
  END IF;
END $article_analytics_roles$;
