-- Phase 3: the same browser PushManager subscription can legitimately serve
-- a USER identity and an ADMIN identity on the same origin. Scope uniqueness
-- to recipientKey while still preventing duplicates for one identity.
DROP INDEX IF EXISTS "push_subscriptions_endpointHash_key";
DROP INDEX IF EXISTS "push_subscriptions_origin_installationId_key";

CREATE UNIQUE INDEX IF NOT EXISTS "push_subscription_recipient_origin_installation_unique"
  ON "push_subscriptions"("recipientKey", "origin", "installationId");

CREATE UNIQUE INDEX IF NOT EXISTS "push_subscription_recipient_endpoint_unique"
  ON "push_subscriptions"("recipientKey", "endpointHash");
