-- Phase 2 admin inbox: keep read state on the durable in-app delivery itself.
ALTER TABLE "notification_deliveries"
  ADD COLUMN IF NOT EXISTS "readAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "notification_deliveries_adminId_channel_readAt_createdAt_idx"
  ON "notification_deliveries"("adminId", "channel", "readAt", "createdAt");
