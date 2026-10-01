-- Explicit source policy for the personal public identity.
-- Existing public profiles stay independent by default so their saved public
-- name/avatar cannot be overwritten by future account-profile syncs.
ALTER TABLE "user_public_profiles"
  ADD COLUMN IF NOT EXISTS "followAccountIdentity" BOOLEAN NOT NULL DEFAULT false;
