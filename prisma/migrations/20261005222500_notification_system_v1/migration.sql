-- Durable notification control plane: events, preferences, policies, device subscriptions and channel deliveries.

CREATE TABLE "notification_events" (
  "id" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "entityType" TEXT,
  "entityId" TEXT,
  "entitySlug" TEXT,
  "ownerUserId" TEXT,
  "actorUserId" TEXT,
  "actorAdminId" TEXT,
  "payload" JSONB NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "supersededAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_preferences" (
  "id" TEXT NOT NULL,
  "recipientKey" TEXT NOT NULL,
  "recipientType" TEXT NOT NULL,
  "userId" TEXT,
  "adminId" TEXT,
  "version" INTEGER NOT NULL DEFAULT 2,
  "etag" INTEGER NOT NULL DEFAULT 1,
  "settings" JSONB NOT NULL,
  "migratedFrom" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_policies" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "defaultEnabled" BOOLEAN NOT NULL DEFAULT false,
  "settings" JSONB,
  "updatedByAdminId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_policies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "push_subscriptions" (
  "id" TEXT NOT NULL,
  "recipientKey" TEXT NOT NULL,
  "recipientType" TEXT NOT NULL,
  "userId" TEXT,
  "adminId" TEXT,
  "installationId" TEXT NOT NULL,
  "origin" TEXT NOT NULL,
  "endpointHash" TEXT NOT NULL,
  "endpointEncrypted" TEXT NOT NULL,
  "p256dhEncrypted" TEXT NOT NULL,
  "authEncrypted" TEXT NOT NULL,
  "deviceName" TEXT,
  "userAgent" TEXT,
  "status" TEXT NOT NULL DEFAULT 'active',
  "generation" INTEGER NOT NULL DEFAULT 1,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_deliveries" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "recipientKey" TEXT NOT NULL,
  "recipientType" TEXT NOT NULL,
  "userId" TEXT,
  "adminId" TEXT,
  "channel" TEXT NOT NULL,
  "destinationKey" TEXT NOT NULL,
  "pushSubscriptionId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ttlAt" TIMESTAMP(3),
  "acceptedAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "providerMessageId" TEXT,
  "skipReason" TEXT,
  "lastError" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_events_eventKey_key" ON "notification_events"("eventKey");
CREATE INDEX "notification_events_type_occurredAt_idx" ON "notification_events"("type", "occurredAt");
CREATE INDEX "notification_events_entityType_entityId_occurredAt_idx" ON "notification_events"("entityType", "entityId", "occurredAt");
CREATE INDEX "notification_events_ownerUserId_occurredAt_idx" ON "notification_events"("ownerUserId", "occurredAt");

CREATE UNIQUE INDEX "notification_preferences_recipientKey_key" ON "notification_preferences"("recipientKey");
CREATE UNIQUE INDEX "notification_preferences_userId_key" ON "notification_preferences"("userId");
CREATE UNIQUE INDEX "notification_preferences_adminId_key" ON "notification_preferences"("adminId");
CREATE INDEX "notification_preferences_recipientType_updatedAt_idx" ON "notification_preferences"("recipientType", "updatedAt");

CREATE UNIQUE INDEX "notification_policies_key_key" ON "notification_policies"("key");
CREATE UNIQUE INDEX "notification_policies_eventType_channel_key" ON "notification_policies"("eventType", "channel");
CREATE INDEX "notification_policies_channel_enabled_idx" ON "notification_policies"("channel", "enabled");

CREATE UNIQUE INDEX "push_subscriptions_endpointHash_key" ON "push_subscriptions"("endpointHash");
CREATE UNIQUE INDEX "push_subscriptions_origin_installationId_key" ON "push_subscriptions"("origin", "installationId");
CREATE INDEX "push_subscriptions_recipientKey_status_updatedAt_idx" ON "push_subscriptions"("recipientKey", "status", "updatedAt");

CREATE UNIQUE INDEX "notification_delivery_unique" ON "notification_deliveries"("eventId", "recipientKey", "channel", "destinationKey");
CREATE INDEX "notification_deliveries_status_nextAttemptAt_channel_idx" ON "notification_deliveries"("status", "nextAttemptAt", "channel");
CREATE INDEX "notification_deliveries_recipientKey_createdAt_idx" ON "notification_deliveries"("recipientKey", "createdAt");
CREATE INDEX "notification_deliveries_pushSubscriptionId_status_idx" ON "notification_deliveries"("pushSubscriptionId", "status");

ALTER TABLE "notification_events" ADD CONSTRAINT "ne_owner_fk" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notification_events" ADD CONSTRAINT "ne_actor_user_fk" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notification_events" ADD CONSTRAINT "ne_actor_admin_fk" FOREIGN KEY ("actorAdminId") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "notification_preferences" ADD CONSTRAINT "np_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "np_admin_fk" FOREIGN KEY ("adminId") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_policies" ADD CONSTRAINT "npol_admin_fk" FOREIGN KEY ("updatedByAdminId") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "push_subscriptions" ADD CONSTRAINT "ps_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "ps_admin_fk" FOREIGN KEY ("adminId") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification_deliveries" ADD CONSTRAINT "nd_event_fk" FOREIGN KEY ("eventId") REFERENCES "notification_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "nd_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "nd_admin_fk" FOREIGN KEY ("adminId") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "nd_push_fk" FOREIGN KEY ("pushSubscriptionId") REFERENCES "push_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Preserve the existing false/ambiguous email choice for all accounts that predate v2.
INSERT INTO "notification_preferences" (
  "id","recipientKey","recipientType","userId","version","etag","settings","migratedFrom","updatedAt"
)
SELECT
  'np_user_' || md5(u."id"),
  'USER:' || u."id",
  'USER',
  u."id",
  2,
  1,
  jsonb_build_object(
    'version', 2,
    'channels', jsonb_build_object(
      'in_app', true,
      'email', CASE
        WHEN u."notificationSettings" IS NOT NULL
          AND (u."notificationSettings"::jsonb ? 'emailAlerts')
        THEN COALESCE((u."notificationSettings"::jsonb ->> 'emailAlerts')::boolean, false)
        ELSE false
      END,
      'push', false,
      'sms', false
    ),
    'categories', '{}'::jsonb,
    'events', '{}'::jsonb,
    'quietHours', jsonb_build_object(
      'enabled', false,
      'start', '22:00',
      'end', '08:00',
      'timezone', 'Asia/Tehran',
      'channels', jsonb_build_object('email', true, 'push', true)
    ),
    'pushDetailMode', 'private'
  ),
  'legacy-user-notificationSettings',
  CURRENT_TIMESTAMP
FROM "users" u
ON CONFLICT ("recipientKey") DO NOTHING;

INSERT INTO "notification_preferences" (
  "id","recipientKey","recipientType","adminId","version","etag","settings","migratedFrom","updatedAt"
)
SELECT
  'np_admin_' || md5(a."id"),
  'ADMIN:' || a."id",
  'ADMIN',
  a."id",
  2,
  1,
  jsonb_build_object(
    'version', 2,
    'channels', jsonb_build_object('in_app', true, 'email', true, 'push', false, 'sms', false),
    'categories', '{}'::jsonb,
    'events', '{}'::jsonb,
    'quietHours', jsonb_build_object(
      'enabled', false,
      'start', '22:00',
      'end', '08:00',
      'timezone', 'Asia/Tehran',
      'channels', jsonb_build_object('email', true, 'push', true)
    ),
    'pushDetailMode', 'private'
  ),
  'admin-default-v2',
  CURRENT_TIMESTAMP
FROM "admin_users" a
WHERE a."status" = 'active'
ON CONFLICT ("recipientKey") DO NOTHING;

-- SMS is globally disabled in this release even if provider credentials exist.
INSERT INTO "notification_policies" (
  "id","key","eventType","channel","enabled","defaultEnabled","settings","updatedAt"
) VALUES (
  'npol_sms_global',
  '*:sms',
  '*',
  'sms',
  false,
  false,
  '{"locked":true,"reason":"notification_sms_disabled_for_release"}'::jsonb,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("eventType","channel") DO NOTHING;
