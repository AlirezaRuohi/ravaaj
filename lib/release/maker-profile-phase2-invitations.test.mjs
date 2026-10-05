import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20260901060000_workspace_collaboration_invites/migration.sql");
const service = read("lib/workspaces/collaboration-invites.ts");
const legacyService = read("lib/workspaces/service.ts");
const legacyAccept = read("app/api/me/workspaces/invites/route.ts");
const recipientRoute = read("app/api/team-invites/[id]/route.ts");
const managerRoute = read("app/api/me/workspaces/[id]/team/invites/route.ts");
const accessManagement = read("lib/workspaces/access-management.ts");
const accessManagerUi = read("components/workspaces/WorkspaceAccessManager.tsx");
const inviteClient = read("app/team-invite/[id]/CollaborationInviteClient.tsx");
const verifyOtp = read("app/api/auth/verify-otp/route.ts");
const accountMerge = read("lib/auth/account-merge.ts");

test("collaboration invitations have an explicit lifecycle, delivery budget and one-pending-recipient constraint", () => {
  assert.match(schema, /enum WorkspaceCollaborationInviteStatus\s*\{[\s\S]*pending[\s\S]*accepted[\s\S]*declined[\s\S]*revoked[\s\S]*expired/);
  assert.match(schema, /model WorkspaceCollaborationInvite\s*\{/);
  assert.match(migration, /one_pending_recipient_key/);
  assert.match(migration, /WHERE "status" = 'pending'/);
  assert.match(migration, /delivery_attempts_check/);
  assert.match(migration, /owner_role_check/);
  assert.match(service, /MAX_DELIVERY_ATTEMPTS = 8/);
  assert.match(service, /DELIVERY_COOLDOWN_MS = 60 \* 1000/);
  assert.match(service, /WORKSPACE_DAILY_DELIVERY_BUDGET = 50/);
  assert.match(service, /workspaceCollaborationDeliveryAttempt\.count/);
});

test("known Ravaj users can no longer be directly inserted by the legacy invite function", () => {
  const fn = legacyService.match(/export async function inviteWorkspaceMember[\s\S]*?\n}\n\nexport type WorkspaceTransactionClient/)?.[0] ?? "";
  assert.doesNotMatch(fn, /workspaceMember\.upsert/);
  assert.doesNotMatch(fn, /workspaceMember\.create/);
  assert.match(fn, /must explicitly accept|must.*accept|باید.*پذیر/iu);
  assert.match(legacyAccept, /emailVerifiedAt/);
  assert.match(legacyAccept, /phoneVerifiedAt/);
  assert.match(legacyAccept, /updateMany\([\s\S]*status: "pending"/);
  assert.match(legacyAccept, /already-active role is never silently changed/i);
});

test("external consent tokens are hashed, not returned to managers, and revalidated inside mutations", () => {
  assert.match(service, /crypto\.randomBytes\(32\)\.toString\("base64url"\)/);
  assert.match(service, /crypto\.timingSafeEqual/);
  assert.match(service, /tokenHash: tokenHash\(rawToken\)/);
  assert.match(service, /raw magic token is intentionally never returned to the inviter/i);
  const createReturn = service.match(/raw magic token is intentionally[\s\S]*?return \{[\s\S]*?\n  \};/)?.[0] ?? "";
  assert.doesNotMatch(createReturn, /rawToken|inviteToken/);
  assert.match(service, /fresh = await tx\.workspaceCollaborationInvite\.findUnique/);
  assert.match(service, /tokenMatches\(rawToken, fresh\.tokenHash\)/);
  assert.match(service, /tokenMatches\(rawToken, invite\.tokenHash\)/);
});

test("magic links keep secrets out of request URLs and invite mutations enforce same origin", () => {
  assert.match(service, /#token=/);
  assert.match(inviteClient, /window\.location\.hash/);
  assert.match(inviteClient, /window\.history\.replaceState/);
  assert.match(recipientRoute, /isSameOriginMutation\(request\)/);
  assert.match(managerRoute, /isSameOriginMutation\(request\)/);
});

test("workspace access remains separate from public-team consent", () => {
  // accessRole stays in the schema only so previously issued collaboration
  // invitations remain readable/acceptable during the compatibility window.
  assert.match(schema, /accessRole\s+WorkspaceMemberRole\?/);
  assert.match(service, /REGISTRATION_REQUIRED/);
  const createSection = service.match(/export async function createCollaborationInvite[\s\S]*?function publicInviteView/)?.[0] ?? "";
  assert.match(createSection, /accessRole:\s*null/);
  assert.doesNotMatch(managerRoute, /accessRole\s*:/);
  assert.match(accessManagement, /const ACCESS_ROLES = new Set<WorkspaceMemberRole>/);
  assert.match(accessManagement, /WorkspaceMemberRole\.admin/);
  assert.match(accessManagement, /WorkspaceMemberRole\.content/);
  assert.match(accessManagement, /WorkspaceMemberRole\.finance/);
  const allowed = accessManagement.match(/const ACCESS_ROLES[\s\S]*?\]\);/)?.[0] ?? "";
  assert.doesNotMatch(allowed, /WorkspaceMemberRole\.owner/);
  assert.match(accessManagerUi, /دادن دسترسی/);
  assert.match(service, /Never silently downgrade\/change an already-active permission role/);
});

test("external collaborators are linked after later verified signup without publishing their personal profile", () => {
  assert.match(service, /claimExternalTeamMembershipsForUser/);
  assert.match(service, /emailVerifiedAt/);
  assert.match(service, /phoneVerifiedAt/);
  assert.match(verifyOtp, /claimExternalTeamMembershipsForUser\(user\.id\)/);
  assert.doesNotMatch(service.match(/claimExternalTeamMembershipsForUser[\s\S]*$/)?.[0] ?? "", /userPublicProfile\.(create|upsert|update)/);
});

test("account merge preserves public profile, team rows and collaboration invitation references", () => {
  assert.match(accountMerge, /mergePublicProfileAndTeamState/);
  assert.match(accountMerge, /tx\.userPublicProfile/);
  assert.match(accountMerge, /tx\.workspaceTeamMember/);
  assert.match(accountMerge, /tx\.workspaceCollaborationInvite\.updateMany/);
  assert.match(accountMerge, /target account's privacy choice always wins/i);
});


test("phase 2 hardening closes CSRF, invite-spam and response race edges", () => {
  const sameOrigin = read("lib/http/same-origin.ts");
  const validation = read("lib/public-profiles/validation.ts");
  assert.match(sameOrigin, /fetchSite === "cross-site" \|\| fetchSite === "same-site"/);
  assert.match(sameOrigin, /if \(!origin\) return false/);
  assert.doesNotMatch(sameOrigin, /x-original-host|x-forwarded-host/);
  assert.match(service, /ACTOR_HOURLY_CREATE_BUDGET = 20/);
  assert.match(service, /RECIPIENT_DAILY_CREATE_BUDGET = 8/);
  assert.match(service, /assertCreateInviteBudget/);
  assert.match(migration, /invitedByUserId_createdAt_idx/);
  assert.match(migration, /recipientKey_createdAt_idx/);
  assert.match(service, /assertFreshMatchedRecipient\(tx, invite, authorized\.matchedUserId\)/);
  assert.match(service, /assertFreshMatchedRecipient\(tx, fresh, authorized\.matchedUserId\)/);
  const revoke = service.match(/export async function revokeCollaborationInvite[\s\S]*?\n}\n\nexport function collaborationInviteErrorResponse/)?.[0] ?? "";
  assert.match(revoke, /updateMany/);
  assert.match(revoke, /status: WorkspaceCollaborationInviteStatus\.pending/);
  assert.match(revoke, /claimed\.count !== 1/);
  assert.match(validation, /normalizePublicImageUrl/);
  assert.match(validation, /public\.blob\.vercel-storage\.com/);
  assert.match(service, /normalizePublicImageUrl\(input\.avatarUrl\)/);
});
