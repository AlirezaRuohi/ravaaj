import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const schema = read("prisma/schema.prisma");
const service = read("lib/workspaces/collaboration-invites.ts");
const publicTeam = read("lib/workspaces/public-team.ts");
const maker = read("app/makers/[slug]/page.tsx");
const navigation = read("lib/public-profiles/navigation.ts");
const migration = read("prisma/migrations/20260901204500_public_team_phase4_hardening/migration.sql");
const teamApi = read("app/api/me/workspaces/[id]/public-team/route.ts");
const consentApi = read("app/api/me/team-memberships/route.ts");

 test("public team visibility requires collaborator and manager consent", () => {
  const model = schema.match(/model WorkspaceTeamMember\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(model, /consentVisible\s+Boolean\s+@default\(false\)/);
  assert.match(model, /managerVisible\s+Boolean\s+@default\(true\)/);
  assert.doesNotMatch(model, /publicVisible/);
  assert.match(publicTeam, /consentVisible && row\.managerVisible/);
  assert.match(maker, /consentVisible: true, managerVisible: true/);
});

test("registered collaborator internal links require an actually public people profile", () => {
  assert.match(navigation, /registeredProfilePublic/);
  assert.match(navigation, /username && input\.registeredProfilePublic/);
  assert.match(maker, /visibility === "public"/);
  assert.match(navigation, /kind: "portfolio"/);
  assert.match(navigation, /kind: "website"/);
});

test("manager and collaborator mutations are same-origin, rate limited and size bounded", () => {
  for (const api of [teamApi, consentApi]) {
    assert.match(api, /isSameOriginMutation\(request\)/);
    assert.match(api, /authenticatedWriteRateLimit/);
    assert.match(api, /MAX_BODY_BYTES = 8 \* 1024/);
    assert.match(api, /TextEncoder/);
  }
  assert.match(publicTeam, /data: \{ consentVisible: visible \}/);
  assert.match(publicTeam, /data\.managerVisible/);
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

test("owner cannot be requested through collaboration invitation", () => {
  const normalize = service.match(/function normalizeAccessRole[\s\S]*?\n}/)?.[0] ?? "";
  assert.match(normalize, /new Set<WorkspaceMemberRole>/);
  assert.match(normalize, /WorkspaceMemberRole\.admin/);
  assert.match(normalize, /WorkspaceMemberRole\.content/);
  assert.match(normalize, /WorkspaceMemberRole\.finance/);
  assert.doesNotMatch(normalize, /WorkspaceMemberRole\.owner/);
});
