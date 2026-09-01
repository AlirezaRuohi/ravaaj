-- Maker / Team public-profile foundation.
-- Authorization remains in workspace_members. These tables contain only
-- explicitly public presentation data and opt-in collaborator metadata.

DO $$ BEGIN
  CREATE TYPE "PublicProfileVisibility" AS ENUM ('public', 'unlisted', 'private');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WorkspaceTeamMemberType" AS ENUM ('registered', 'external');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "WorkspaceTeamMemberStatus" AS ENUM ('pending', 'active', 'declined', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "user_public_profiles" (
  "userId" TEXT NOT NULL,
  "displayName" TEXT,
  "avatarUrl" TEXT,
  "headline" TEXT,
  "bio" TEXT,
  "publicCity" TEXT,
  "websiteUrl" TEXT,
  "portfolioUrl" TEXT,
  "socialLinks" JSONB,
  "visibility" "PublicProfileVisibility" NOT NULL DEFAULT 'private',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_public_profiles_pkey" PRIMARY KEY ("userId")
);
CREATE INDEX IF NOT EXISTS "user_public_profiles_visibility_updatedAt_idx"
  ON "user_public_profiles"("visibility", "updatedAt");
ALTER TABLE "user_public_profiles" DROP CONSTRAINT IF EXISTS "user_public_profiles_userId_fkey";
ALTER TABLE "user_public_profiles" ADD CONSTRAINT "user_public_profiles_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "workspace_public_profiles" (
  "workspaceId" TEXT NOT NULL,
  "headline" TEXT,
  "coverImageUrl" TEXT,
  "publicLocation" TEXT,
  "specialties" JSONB,
  "socialLinks" JSONB,
  "visibility" "PublicProfileVisibility" NOT NULL DEFAULT 'public',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_public_profiles_pkey" PRIMARY KEY ("workspaceId")
);
CREATE INDEX IF NOT EXISTS "workspace_public_profiles_visibility_updatedAt_idx"
  ON "workspace_public_profiles"("visibility", "updatedAt");
ALTER TABLE "workspace_public_profiles" DROP CONSTRAINT IF EXISTS "workspace_public_profiles_workspaceId_fkey";
ALTER TABLE "workspace_public_profiles" ADD CONSTRAINT "workspace_public_profiles_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "workspace_team_members" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "userId" TEXT,
  "workspaceMemberId" TEXT,
  "memberType" "WorkspaceTeamMemberType" NOT NULL,
  "displayName" TEXT NOT NULL,
  "avatarUrl" TEXT,
  "publicTitle" TEXT NOT NULL,
  "publicBio" TEXT,
  "portfolioUrl" TEXT,
  "websiteUrl" TEXT,
  "publicVisible" BOOLEAN NOT NULL DEFAULT false,
  "publicOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "WorkspaceTeamMemberStatus" NOT NULL DEFAULT 'pending',
  "consentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_team_members_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_team_members_workspaceMemberId_key"
  ON "workspace_team_members"("workspaceMemberId");
CREATE UNIQUE INDEX IF NOT EXISTS "workspace_team_members_workspaceId_userId_key"
  ON "workspace_team_members"("workspaceId", "userId");
CREATE INDEX IF NOT EXISTS "workspace_team_members_workspaceId_status_publicVisible_publicOrder_idx"
  ON "workspace_team_members"("workspaceId", "status", "publicVisible", "publicOrder");
CREATE INDEX IF NOT EXISTS "workspace_team_members_userId_status_idx"
  ON "workspace_team_members"("userId", "status");

ALTER TABLE "workspace_team_members" DROP CONSTRAINT IF EXISTS "workspace_team_members_workspaceId_fkey";
ALTER TABLE "workspace_team_members" ADD CONSTRAINT "workspace_team_members_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workspace_team_members" DROP CONSTRAINT IF EXISTS "workspace_team_members_userId_fkey";
ALTER TABLE "workspace_team_members" ADD CONSTRAINT "workspace_team_members_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workspace_team_members" DROP CONSTRAINT IF EXISTS "workspace_team_members_workspaceMemberId_fkey";
ALTER TABLE "workspace_team_members" ADD CONSTRAINT "workspace_team_members_workspaceMemberId_fkey"
  FOREIGN KEY ("workspaceMemberId") REFERENCES "workspace_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
