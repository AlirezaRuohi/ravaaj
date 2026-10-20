CREATE TABLE "referral_link_visits" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "viewCount" INTEGER NOT NULL DEFAULT 1,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referral_link_visits_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "referral_link_visits_code_visitorHash_key" ON "referral_link_visits"("code","visitorHash");
CREATE INDEX "referral_link_visits_code_lastSeenAt_idx" ON "referral_link_visits"("code","lastSeenAt");

CREATE TABLE "referral_link_signups" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referral_link_signups_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "referral_link_signups_userId_key" ON "referral_link_signups"("userId");
CREATE INDEX "referral_link_signups_code_createdAt_idx" ON "referral_link_signups"("code","createdAt");

DELETE FROM "admin_records"
WHERE "entity" = 'referralAliases'
  AND COALESCE("data"->>'kind', 'custom') = 'custom';
