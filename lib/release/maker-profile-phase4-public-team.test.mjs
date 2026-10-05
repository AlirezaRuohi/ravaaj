import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const schema = read("prisma/schema.prisma");
const service = read("lib/workspaces/collaboration-invites.ts");
const publicTeam = read("lib/workspaces/public-team.ts");
const maker = read("app/makers/[slug]/page.tsx");
const makerData = read("lib/public-profiles/makers.ts");
const navigation = read("lib/public-profiles/navigation.ts");
const bridgeMigration = read("prisma/migrations/20260901071500_public_team_phase4_hardening/migration.sql");
const bridgeCompatMigration = read("prisma/migrations/20260901120000_public_team_phase4_bridge_compat/migration.sql");
const migration = read("prisma/migrations/20260901204500_public_team_phase4_hardening/migration.sql");
const teamApi = read("app/api/me/workspaces/[id]/public-team/route.ts");
const legacyTeamApi = read("app/api/me/workspaces/[id]/team/members/[memberId]/route.ts");
const consentApi = read("app/api/me/team-memberships/route.ts");
const legacyConsentApi = read("app/api/me/team-members/[memberId]/route.ts");
const boundedJson = read("lib/http/bounded-json.ts");
const managerUi = read("components/workspaces/PublicTeamManager.tsx");
const accessManagement = read("lib/workspaces/access-management.ts");

// Git checks out CRLF on Windows; compare canonical migration content.
const sha256 = (value) => crypto.createHash("sha256").update(value.replace(/\r\n/g, "\n")).digest("hex");

test("public team visibility requires collaborator and manager consent", () => {
  const model = schema.match(/model WorkspaceTeamMember\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(model, /consentVisible\s+Boolean\s+@default\(false\)/);
  assert.match(model, /managerVisible\s+Boolean\s+@default\(true\)/);
  assert.doesNotMatch(model, /publicVisible/);
  assert.match(publicTeam, /consentVisible && row\.managerVisible/);
  assert.match(makerData, /consentVisible: true,\s*managerVisible: true/);
});

test("registered collaborator internal links require an actually public people profile", () => {
  assert.match(navigation, /memberType:\s*WorkspaceTeamMemberType/);
  assert.match(navigation, /input\.memberType === "registered"/);
  assert.match(navigation, /registeredProfilePublic/);
  assert.match(navigation, /username && input\.registeredProfilePublic/);
  assert.match(navigation, /if \(input\.memberType !== "external"\) return null/);
  assert.match(makerData, /memberType: true/);
  assert.match(makerData, /memberType: member\.memberType/);
  assert.match(makerData, /PublicProfileVisibility\.public/);
  assert.match(maker, /member\.destination/);
  assert.match(navigation, /kind: "portfolio"/);
  assert.match(navigation, /kind: "website"/);
});

test("phase4 mutations are same-origin, rate limited and genuinely stream-size-bounded", () => {
  for (const api of [teamApi, legacyTeamApi, consentApi, legacyConsentApi]) {
    assert.match(api, /isSameOriginMutation\(request\)/);
    assert.match(api, /authenticatedWriteRateLimit/);
    assert.match(api, /MAX_BODY_BYTES = 8 \* 1024/);
    assert.match(api, /readBoundedJsonObject\(request, MAX_BODY_BYTES\)/);
    assert.doesNotMatch(api, /request\.text\(\)/);
  }
  assert.match(boundedJson, /request\.body\.getReader\(\)/);
  assert.match(boundedJson, /totalBytes \+= value\.byteLength/);
  assert.match(boundedJson, /totalBytes > safeMaxBytes/);
  assert.match(boundedJson, /Array\.isArray\(parsed\)/);
  assert.match(publicTeam, /data: \{ consentVisible: visible \}/);
  assert.match(publicTeam, /data\.managerVisible/);
});

test("manager can edit accepted collaborator title and multiline bio without touching consent", () => {
  assert.match(publicTeam, /publicTitle\?: unknown/);
  assert.match(publicTeam, /publicBio\?: unknown/);
  assert.match(publicTeam, /cleanPublicText\(input\.publicTitle, PUBLIC_PROFILE_LIMITS\.headline\)/);
  assert.match(publicTeam, /cleanPublicMultilineText\(input\.publicBio, PUBLIC_PROFILE_LIMITS\.bio\)/);
  assert.match(publicTeam, /INVALID_MANAGER_VISIBILITY/);
  assert.match(publicTeam, /status: WorkspaceTeamMemberStatus\.active, consentAt: \{ not: null \}/);
  assert.match(teamApi, /publicTitle: body\.publicTitle/);
  assert.match(teamApi, /publicBio: body\.publicBio/);
  assert.match(managerUi, /ویرایش/);
  assert.match(managerUi, /patchMember/);
});

test("registered users' private account avatars are never copied into public team rows", () => {
  const createSection = service.match(/export async function createCollaborationInvite[\s\S]*?function publicInviteView/)?.[0] ?? "";
  assert.doesNotMatch(createSection, /targetUser\?\.avatar/);
  assert.match(createSection, /Never copy a registered user's private account avatar/);
  assert.match(service, /normalizePublicImageUrl\(input\.avatarUrl\)/);
});

test("external accepted collaborators retain a scoped hashed consent credential", () => {
  assert.match(schema, /externalConsentTokenHash\s+String\?\s+@unique/);
  assert.match(service, /externalConsentTokenHash: invite\.tokenHash/);
  assert.match(service, /manageCollaborationConsent/);
  assert.match(service, /tokenMatches\(rawToken, invite\.teamMember\.externalConsentTokenHash\)/);
  assert.match(service, /externalConsentTokenHash: null/);
});

test("delivery budget uses an append-only attempt ledger and phase4 migration enforces invariants", () => {
  assert.match(schema, /model WorkspaceCollaborationDeliveryAttempt/);
  assert.match(service, /workspaceCollaborationDeliveryAttempt\.count/);
  assert.match(service, /workspaceCollaborationDeliveryAttempt\.create/);
  assert.match(migration, /workspace_collaboration_delivery_attempts/);
  assert.match(migration, /consentVisible/);
  assert.match(migration, /managerVisible/);
});

test("historical phase4 migrations stay immutable and compatibility is forward-only", () => {
  assert.equal(sha256(bridgeMigration), "f7afec7743dfa88256cd499f66885ff391391c769901f7ef59e6661f66b72106");
  assert.equal(sha256(migration), "09ed33b8e2df8784c3e63c4e07d4da6174d2433e6d7f9a8679bcc2998bdede95");
  assert.match(bridgeCompatMigration, /column_name = 'publicVisible'/);
  assert.match(bridgeCompatMigration, /column_name = 'externalConsentTokenHash'/);
  assert.match(bridgeCompatMigration, /DROP COLUMN IF EXISTS "consentVisible"/);
  assert.match(bridgeCompatMigration, /DROP COLUMN IF EXISTS "managerVisible"/);
  assert.match(bridgeCompatMigration, /DROP COLUMN IF EXISTS "nextTokenHash"/);
  assert.match(bridgeCompatMigration, /safe no-op/);
});

test("public collaboration invitations cannot grant workspace access", () => {
  const createSection = service.match(/export async function createCollaborationInvite[\s\S]*?function publicInviteView/)?.[0] ?? "";
  assert.match(createSection, /accessRole:\s*null/);
  assert.doesNotMatch(managerUi, /accessRole/);

  const allowed = accessManagement.match(/const ACCESS_ROLES[\s\S]*?\]\);/)?.[0] ?? "";
  assert.match(allowed, /WorkspaceMemberRole\.admin/);
  assert.match(allowed, /WorkspaceMemberRole\.content/);
  assert.match(allowed, /WorkspaceMemberRole\.finance/);
  assert.doesNotMatch(allowed, /WorkspaceMemberRole\.owner/);
});
