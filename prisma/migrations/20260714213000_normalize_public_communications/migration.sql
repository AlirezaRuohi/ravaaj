-- Phase 4: normalize public communication subscriptions, deliveries, launch
-- reminders, and contact messages. Legacy AdminRecord rows are preserved as
-- historical evidence and can be pruned after a verified production rollout.

CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "confirmTokenHash" TEXT,
  "confirmExpiresAt" TIMESTAMP(3),
  "unsubscribeTokenHash" TEXT,
  "confirmedAt" TIMESTAMP(3),
  "unsubscribedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "newsletter_subscribers_email_key"
  ON "newsletter_subscribers" ("email");
CREATE INDEX IF NOT EXISTS "newsletter_subscribers_status_createdAt_idx"
  ON "newsletter_subscribers" ("status", "createdAt");

CREATE TABLE IF NOT EXISTS "communication_deliveries" (
  "id" TEXT NOT NULL,
  "campaignRecordId" TEXT NOT NULL,
  "subscriberId" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'email',
  "status" TEXT NOT NULL DEFAULT 'queued',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "sentAt" TIMESTAMP(3),
  "lastError" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "communication_deliveries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "communication_deliveries_subscriberId_fkey"
    FOREIGN KEY ("subscriberId") REFERENCES "newsletter_subscribers"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "communication_deliveries_campaignRecordId_subscriberId_channel_key"
  ON "communication_deliveries" ("campaignRecordId", "subscriberId", "channel");
CREATE INDEX IF NOT EXISTS "communication_deliveries_campaignRecordId_status_idx"
  ON "communication_deliveries" ("campaignRecordId", "status");
CREATE INDEX IF NOT EXISTS "communication_deliveries_subscriber_createdAt_idx"
  ON "communication_deliveries" ("subscriberId", "createdAt");

CREATE TABLE IF NOT EXISTS "launch_reminders" (
  "id" TEXT NOT NULL,
  "launchKey" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "userId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'active',
  "phoneVerifiedAt" TIMESTAMP(3),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "processingAt" TIMESTAMP(3),
  "lastAttemptAt" TIMESTAMP(3),
  "nextAttemptAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "lastError" TEXT,
  "delivery" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "launch_reminders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "launch_reminders_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "launch_reminders_launchKey_phone_key"
  ON "launch_reminders" ("launchKey", "phone");
CREATE UNIQUE INDEX IF NOT EXISTS "launch_reminders_launchKey_userId_key"
  ON "launch_reminders" ("launchKey", "userId");
CREATE INDEX IF NOT EXISTS "launch_reminders_userId_status_idx"
  ON "launch_reminders" ("userId", "status");
CREATE INDEX IF NOT EXISTS "launch_reminders_launchKey_status_idx"
  ON "launch_reminders" ("launchKey", "status");
CREATE INDEX IF NOT EXISTS "launch_reminders_status_nextAttemptAt_updatedAt_idx"
  ON "launch_reminders" ("status", "nextAttemptAt", "updatedAt");

CREATE TABLE IF NOT EXISTS "contact_messages" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "name" TEXT NOT NULL,
  "contact" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'new',
  "riskLevel" TEXT NOT NULL DEFAULT 'low',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_messages_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "contact_messages_status_createdAt_idx"
  ON "contact_messages" ("status", "createdAt");
CREATE INDEX IF NOT EXISTS "contact_messages_userId_createdAt_idx"
  ON "contact_messages" ("userId", "createdAt");

-- Newsletter subscribers: retain the newest row for each normalized email.
WITH ranked AS (
  SELECT
    ar."recordId" AS id,
    LOWER(TRIM(ar.data->>'email')) AS email,
    COALESCE(NULLIF(ar.status, ''), NULLIF(ar.data->>'status', ''), 'pending') AS status,
    NULLIF(ar.data->>'confirmTokenHash', '') AS "confirmTokenHash",
    CASE WHEN COALESCE(ar.data->>'confirmExpiresAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
      THEN (ar.data->>'confirmExpiresAt')::timestamptz END AS "confirmExpiresAt",
    NULLIF(ar.data->>'unsubscribeTokenHash', '') AS "unsubscribeTokenHash",
    CASE WHEN COALESCE(ar.data->>'confirmedAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
      THEN (ar.data->>'confirmedAt')::timestamptz END AS "confirmedAt",
    CASE WHEN COALESCE(ar.data->>'unsubscribedAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
      THEN (ar.data->>'unsubscribedAt')::timestamptz END AS "unsubscribedAt",
    ar."createdAt",
    ar."updatedAt",
    ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(ar.data->>'email')) ORDER BY ar."updatedAt" DESC, ar.id DESC) AS rn
  FROM "admin_records" ar
  WHERE ar.entity = 'newsletter'
    AND COALESCE(TRIM(ar.data->>'email'), '') <> ''
)
INSERT INTO "newsletter_subscribers" (
  "id", "email", "status", "confirmTokenHash", "confirmExpiresAt",
  "unsubscribeTokenHash", "confirmedAt", "unsubscribedAt", "createdAt", "updatedAt"
)
SELECT id, email, status, "confirmTokenHash", "confirmExpiresAt",
       "unsubscribeTokenHash", "confirmedAt", "unsubscribedAt", "createdAt", "updatedAt"
FROM ranked
WHERE rn = 1
ON CONFLICT DO NOTHING;

-- Delivery history follows the surviving normalized subscriber even when the
-- original subscription row was removed by email deduplication.
INSERT INTO "communication_deliveries" (
  "id", "campaignRecordId", "subscriberId", "channel", "status", "attempts",
  "sentAt", "lastError", "metadata", "createdAt", "updatedAt"
)
SELECT
  ar."recordId",
  ar.data->>'campaignId',
  ns.id,
  COALESCE(NULLIF(ar.data->>'channel', ''), 'email'),
  COALESCE(NULLIF(ar.status, ''), NULLIF(ar.data->>'status', ''), 'queued'),
  CASE WHEN COALESCE(ar.data->>'attempts', '') ~ '^\d+$' THEN (ar.data->>'attempts')::integer ELSE 0 END,
  CASE WHEN COALESCE(ar.data->>'sentAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'sentAt')::timestamptz END,
  NULLIF(COALESCE(ar.data->>'error', ar.data->>'lastError'), ''),
  ar.data,
  ar."createdAt",
  ar."updatedAt"
FROM "admin_records" ar
LEFT JOIN "admin_records" legacy_subscriber
  ON legacy_subscriber.entity = 'newsletter'
 AND legacy_subscriber."recordId" = ar.data->>'subscriberId'
JOIN "newsletter_subscribers" ns
  ON ns.id = ar.data->>'subscriberId'
  OR ns.email = LOWER(TRIM(legacy_subscriber.data->>'email'))
WHERE ar.entity = 'communicationDeliveries'
  AND COALESCE(ar.data->>'campaignId', '') <> ''
ON CONFLICT DO NOTHING;

-- Unique indexes enforce one reminder per launch/phone and launch/user. Newest
-- rows are inserted first; conflicting legacy duplicates are skipped.
INSERT INTO "launch_reminders" (
  "id", "launchKey", "phone", "userId", "status", "phoneVerifiedAt",
  "attempts", "processingAt", "lastAttemptAt", "nextAttemptAt", "deliveredAt",
  "lastError", "delivery", "createdAt", "updatedAt"
)
SELECT
  ar."recordId",
  ar.data->>'launchKey',
  ar.data->>'phone',
  CASE WHEN EXISTS (SELECT 1 FROM "users" u WHERE u.id = ar.data->>'userId')
    THEN ar.data->>'userId' ELSE NULL END,
  COALESCE(NULLIF(ar.status, ''), NULLIF(ar.data->>'status', ''), 'active'),
  CASE WHEN COALESCE(ar.data->>'phoneVerifiedAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'phoneVerifiedAt')::timestamptz END,
  CASE WHEN COALESCE(ar.data->>'attempts', '') ~ '^\d+$' THEN (ar.data->>'attempts')::integer ELSE 0 END,
  CASE WHEN COALESCE(ar.data->>'processingAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'processingAt')::timestamptz END,
  CASE WHEN COALESCE(ar.data->>'lastAttemptAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'lastAttemptAt')::timestamptz END,
  CASE WHEN COALESCE(ar.data->>'nextAttemptAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'nextAttemptAt')::timestamptz END,
  CASE WHEN COALESCE(ar.data->>'deliveredAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
    THEN (ar.data->>'deliveredAt')::timestamptz END,
  NULLIF(ar.data->>'lastError', ''),
  ar.data->'delivery',
  ar."createdAt",
  ar."updatedAt"
FROM "admin_records" ar
WHERE ar.entity = 'launchReminders'
  AND COALESCE(ar.data->>'launchKey', '') <> ''
  AND COALESCE(ar.data->>'phone', '') <> ''
ORDER BY ar."updatedAt" DESC, ar.id DESC
ON CONFLICT DO NOTHING;

INSERT INTO "contact_messages" (
  "id", "userId", "name", "contact", "subject", "message", "status",
  "riskLevel", "createdAt", "updatedAt"
)
SELECT
  ar."recordId",
  CASE WHEN EXISTS (SELECT 1 FROM "users" u WHERE u.id = ar.data->>'userId')
    THEN ar.data->>'userId' ELSE NULL END,
  COALESCE(NULLIF(ar.data->>'name', ''), 'بدون نام'),
  COALESCE(NULLIF(ar.data->>'contact', ''), '—'),
  COALESCE(NULLIF(ar.data->>'subject', ''), '—'),
  COALESCE(NULLIF(ar.data->>'message', ''), NULLIF(ar.data->>'body', ''), '—'),
  COALESCE(NULLIF(ar.status, ''), NULLIF(ar.data->>'status', ''), 'new'),
  COALESCE(NULLIF(ar."riskLevel", ''), NULLIF(ar.data->>'riskLevel', ''), 'low'),
  ar."createdAt",
  ar."updatedAt"
FROM "admin_records" ar
WHERE ar.entity = 'contactMessages'
ON CONFLICT DO NOTHING;
