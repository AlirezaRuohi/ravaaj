-- Phase 1 audit hardening.
-- IMPORTANT: the already-released 20260901043000 migration remains immutable.
-- This migration repairs its privacy default, removes authorization coupling,
-- adds the expired lifecycle state, and enforces consent invariants in PostgreSQL.

ALTER TYPE "WorkspaceTeamMemberStatus" ADD VALUE 'expired';

ALTER TABLE "workspace_public_profiles"
  ALTER COLUMN "visibility" SET DEFAULT 'private';

ALTER TABLE "workspace_team_members"
  DROP CONSTRAINT "workspace_team_members_workspaceMemberId_fkey";
DROP INDEX "workspace_team_members_workspaceMemberId_key";
ALTER TABLE "workspace_team_members"
  DROP COLUMN "workspaceMemberId";

ALTER TABLE "workspace_team_members"
  ADD CONSTRAINT "workspace_team_members_registered_identity_check" CHECK (
    ("memberType" = 'registered' AND "userId" IS NOT NULL) OR
    ("memberType" = 'external' AND "userId" IS NULL)
  ),
  ADD CONSTRAINT "workspace_team_members_active_consent_check" CHECK (
    "status" <> 'active' OR "consentAt" IS NOT NULL
  ),
  ADD CONSTRAINT "workspace_team_members_public_visibility_check" CHECK (
    NOT "publicVisible" OR ("status" = 'active' AND "consentAt" IS NOT NULL)
  ),
  ADD CONSTRAINT "workspace_team_members_public_order_check" CHECK (
    "publicOrder" >= 0 AND "publicOrder" <= 10000
  );
