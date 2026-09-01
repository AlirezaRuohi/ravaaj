-- Phase 4 public-team hardening: independent collaborator consent, manager
-- publication control, external post-accept consent credentials and exact
-- delivery-attempt accounting.
ALTER TABLE "workspace_team_members"
  ADD COLUMN "consentVisible" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "managerVisible" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "externalConsentTokenHash" TEXT;

UPDATE "workspace_team_members"
SET "consentVisible" = "publicVisible", "managerVisible" = "publicVisible";

UPDATE "workspace_team_members" AS tm
SET "externalConsentTokenHash" = (
  SELECT ci."tokenHash"
  FROM "workspace_collaboration_invites" ci
  WHERE ci."teamMemberId" = tm."id" AND ci."status" = 'accepted'
  ORDER BY ci."acceptedAt" DESC NULLS LAST, ci."createdAt" DESC
  LIMIT 1
)
WHERE tm."memberType" = 'external' AND tm."status" = 'active';

ALTER TABLE "workspace_team_members" DROP CONSTRAINT "workspace_team_members_public_visibility_check";
DROP INDEX "workspace_team_members_workspaceId_status_publicVisible_publicOrder_idx";
ALTER TABLE "workspace_team_members" DROP COLUMN "publicVisible";

CREATE UNIQUE INDEX "workspace_team_members_externalConsentTokenHash_key"
  ON "workspace_team_members"("externalConsentTokenHash");
CREATE INDEX "workspace_team_members_workspaceId_status_consentVisible_managerVisible_publicOrder_idx"
  ON "workspace_team_members"("workspaceId", "status", "consentVisible", "managerVisible", "publicOrder");
CREATE INDEX "workspace_team_members_userId_status_consentVisible_idx"
  ON "workspace_team_members"("userId", "status", "consentVisible");

ALTER TABLE "workspace_team_members"
  ADD CONSTRAINT "workspace_team_members_consent_visibility_check" CHECK (
    NOT "consentVisible" OR ("status" = 'active' AND "consentAt" IS NOT NULL)
  ),
  ADD CONSTRAINT "workspace_team_members_registered_consent_token_check" CHECK (
    "memberType" <> 'registered' OR "externalConsentTokenHash" IS NULL
  ),
  ADD CONSTRAINT "workspace_team_members_external_consent_token_state_check" CHECK (
    "externalConsentTokenHash" IS NULL OR (
      "memberType" = 'external' AND "status" = 'active' AND "consentAt" IS NOT NULL
    )
  );

-- Known users are referenced by targetUserId. Do not retain a duplicate copy
-- of their email/phone in the invitation row.
UPDATE "workspace_collaboration_invites"
SET "email" = NULL, "phone" = NULL
WHERE "targetUserId" IS NOT NULL OR "status" <> 'pending';
ALTER TABLE "workspace_collaboration_invites"
  DROP CONSTRAINT "workspace_collaboration_invites_recipient_check",
  ADD CONSTRAINT "workspace_collaboration_invites_recipient_check" CHECK (
    ("targetUserId" IS NOT NULL AND "email" IS NULL AND "phone" IS NULL)
    OR
    ("targetUserId" IS NULL AND "status" = 'pending' AND (("email" IS NOT NULL) <> ("phone" IS NOT NULL)))
    OR
    ("targetUserId" IS NULL AND "status" <> 'pending' AND "email" IS NULL AND "phone" IS NULL)
  );

CREATE TABLE "workspace_collaboration_delivery_attempts" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "inviteId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_collaboration_delivery_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "workspace_collaboration_delivery_attempts_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "workspace_collaboration_delivery_attempts_inviteId_fkey"
    FOREIGN KEY ("inviteId") REFERENCES "workspace_collaboration_invites"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "workspace_collaboration_delivery_attempts_workspaceId_createdAt_idx"
  ON "workspace_collaboration_delivery_attempts"("workspaceId", "createdAt");
CREATE INDEX "workspace_collaboration_delivery_attempts_inviteId_createdAt_idx"
  ON "workspace_collaboration_delivery_attempts"("inviteId", "createdAt");

INSERT INTO "workspace_collaboration_delivery_attempts" ("id", "workspaceId", "inviteId", "createdAt")
SELECT ci."id" || ':legacy:' || series.n::text, ci."workspaceId", ci."id",
       COALESCE(ci."lastDeliveryAttemptAt", ci."createdAt")
FROM "workspace_collaboration_invites" ci
CROSS JOIN LATERAL generate_series(1, ci."deliveryAttempts") AS series(n)
WHERE ci."deliveryAttempts" > 0;
