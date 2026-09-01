-- Consent-based collaboration invitations. This path is deliberately separate
-- from workspace authorization membership; an invite may be public-team only
-- or may optionally request a workspace access role.

CREATE TYPE "WorkspaceCollaborationInviteStatus" AS ENUM ('pending', 'accepted', 'declined', 'revoked', 'expired');

CREATE TABLE "workspace_collaboration_invites" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "teamMemberId" TEXT NOT NULL,
  "invitedByUserId" TEXT NOT NULL,
  "targetUserId" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "recipientKey" TEXT NOT NULL,
  "accessRole" "WorkspaceMemberRole",
  "tokenHash" TEXT NOT NULL,
  "status" "WorkspaceCollaborationInviteStatus" NOT NULL DEFAULT 'pending',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "declinedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "deliveryAttempts" INTEGER NOT NULL DEFAULT 0,
  "lastDeliveryAttemptAt" TIMESTAMP(3),
  "lastDeliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_collaboration_invites_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "workspace_collaboration_invites_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "workspace_collaboration_invites_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "workspace_team_members"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "workspace_collaboration_invites_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "workspace_collaboration_invites_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "workspace_collaboration_invites_recipient_check" CHECK (("email" IS NOT NULL) <> ("phone" IS NOT NULL)),
  CONSTRAINT "workspace_collaboration_invites_owner_role_check" CHECK ("accessRole" IS NULL OR "accessRole" <> 'owner'),
  CONSTRAINT "workspace_collaboration_invites_delivery_attempts_check" CHECK ("deliveryAttempts" >= 0 AND "deliveryAttempts" <= 8)
);

CREATE UNIQUE INDEX "workspace_collaboration_invites_tokenHash_key"
  ON "workspace_collaboration_invites"("tokenHash");
CREATE UNIQUE INDEX "workspace_collaboration_invites_one_pending_recipient_key"
  ON "workspace_collaboration_invites"("workspaceId", "recipientKey") WHERE "status" = 'pending';
CREATE INDEX "workspace_collaboration_invites_workspaceId_status_createdAt_idx"
  ON "workspace_collaboration_invites"("workspaceId", "status", "createdAt");
CREATE INDEX "workspace_collaboration_invites_workspaceId_recipientKey_createdAt_idx"
  ON "workspace_collaboration_invites"("workspaceId", "recipientKey", "createdAt");
CREATE INDEX "workspace_collaboration_invites_targetUserId_status_createdAt_idx"
  ON "workspace_collaboration_invites"("targetUserId", "status", "createdAt");
CREATE INDEX "workspace_collaboration_invites_teamMemberId_status_createdAt_idx"
  ON "workspace_collaboration_invites"("teamMemberId", "status", "createdAt");
CREATE INDEX "workspace_collaboration_invites_invitedByUserId_createdAt_idx"
  ON "workspace_collaboration_invites"("invitedByUserId", "createdAt");
CREATE INDEX "workspace_collaboration_invites_recipientKey_createdAt_idx"
  ON "workspace_collaboration_invites"("recipientKey", "createdAt");
