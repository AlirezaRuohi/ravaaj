CREATE TABLE "notification_provider_events" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "deliveryId" TEXT,
    "eventType" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "applied" BOOLEAN NOT NULL DEFAULT false,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notification_provider_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_email_suppressions" (
    "id" TEXT NOT NULL,
    "destinationHash" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "sourceProviderEventId" TEXT,
    "suppressedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "notification_email_suppressions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_provider_event_unique" ON "notification_provider_events"("provider", "providerEventId");
CREATE INDEX "notification_provider_events_providerMessageId_occurredAt_idx" ON "notification_provider_events"("providerMessageId", "occurredAt");
CREATE INDEX "notification_provider_events_deliveryId_occurredAt_idx" ON "notification_provider_events"("deliveryId", "occurredAt");
CREATE UNIQUE INDEX "notification_email_suppressions_destinationHash_key" ON "notification_email_suppressions"("destinationHash");
CREATE INDEX "notification_email_suppressions_reason_suppressedAt_idx" ON "notification_email_suppressions"("reason", "suppressedAt");
