-- Phase 4 public-team hardening is forward-only. Existing accepted/public rows
-- keep their current effective visibility while gaining independent consent and
-- manager visibility switches.
ALTER TABLE "workspace_team_members"
  ADD COLUMN IF NOT EXISTS "consentVisible" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "managerVisible" BOOLEAN NOT NULL DEFAULT true;

UPDATE "workspace_team_members"
SET "consentVisible" = "publicVisible",
    "managerVisible" = true
WHERE "status" = 'active' AND "consentAt" IS NOT NULL;

UPDATE "workspace_team_members"
SET "publicVisible" = false,
    "consentVisible" = false
WHERE "status" <> 'active' OR "consentAt" IS NULL;

CREATE INDEX IF NOT EXISTS "workspace_team_members_workspaceId_status_consentVisible_managerVisible_publicOrder_idx"
  ON "workspace_team_members"("workspaceId", "status", "consentVisible", "managerVisible", "publicOrder");

ALTER TABLE "workspace_team_members"
  DROP CONSTRAINT IF EXISTS "workspace_team_members_public_visibility_requires_consent";
ALTER TABLE "workspace_team_members"
  ADD CONSTRAINT "workspace_team_members_public_visibility_requires_consent"
  CHECK (
    NOT "publicVisible"
    OR (
      "status" = 'active'
      AND "consentAt" IS NOT NULL
      AND "consentVisible" = true
      AND "managerVisible" = true
    )
  );

ALTER TABLE "workspace_team_members"
  ADD CONSTRAINT "workspace_team_members_consent_visibility_requires_acceptance"
  CHECK (NOT "consentVisible" OR ("status" = 'active' AND "consentAt" IS NOT NULL));

ALTER TABLE "workspace_collaboration_invites"
  ADD COLUMN IF NOT EXISTS "nextTokenHash" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_collaboration_invites_nextTokenHash_key"
  ON "workspace_collaboration_invites"("nextTokenHash");
