-- Compatibility shim between the already-created phase-4 bridge migration
-- (20260901071500) and the final phase-4 migration (20260901204500).
--
-- Historical migration files stay immutable. On a fresh chain, 0715 has added
-- temporary split-visibility columns that 2045 also creates. Revert only those
-- bridge additions immediately before 2045. If 2045 has already run on a
-- long-lived database, publicVisible is gone and this migration is a safe no-op.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'workspace_team_members'
      AND column_name = 'publicVisible'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'workspace_team_members'
      AND column_name = 'externalConsentTokenHash'
  ) THEN
    ALTER TABLE "workspace_team_members"
      DROP CONSTRAINT IF EXISTS "workspace_team_members_public_visibility_requires_consent",
      DROP CONSTRAINT IF EXISTS "workspace_team_members_consent_visibility_requires_acceptance";

    DROP INDEX IF EXISTS "workspace_team_members_workspaceId_status_consentVisible_managerVisible_publicOrder_idx";

    ALTER TABLE "workspace_team_members"
      DROP COLUMN IF EXISTS "consentVisible",
      DROP COLUMN IF EXISTS "managerVisible";

    DROP INDEX IF EXISTS "workspace_collaboration_invites_nextTokenHash_key";
    ALTER TABLE "workspace_collaboration_invites"
      DROP COLUMN IF EXISTS "nextTokenHash";
  END IF;
END $$;
