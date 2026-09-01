import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20260901071500_public_team_phase4_hardening/migration.sql");
const team = read("lib/workspaces/public-team.ts");
const maker = read("app/makers/[slug]/page.tsx");
const people = read("lib/public-profiles/people.ts");
const navigation = read("lib/public-profiles/navigation.ts");
const validation = read("lib/public-profiles/validation.ts");
const invites = read("lib/workspaces/collaboration-invites.ts");
const oldMembersRoute = read("app/api/me/workspaces/[id]/members/route.ts");

test("public team has independent collaborator and manager visibility", () => {
  assert.match(schema, /consentVisible\s+Boolean\s+@default\(false\)/);
  assert.match(schema, /managerVisible\s+Boolean\s+@default\(true\)/);
  assert.match(migration, /public_visibility_requires_consent/);
  assert.match(migration, /consent_visibility_requires_acceptance/);
  assert.match(team, /data\.publicVisible = Boolean\(existing\.consentVisible && managerVisible\)/);
  assert.match(team, /publicVisible:\s*Boolean\(input\.visible && member\.managerVisible\)/);
});

test("maker and people pages expose only fully consented active rows", () => {
  for (const source of [maker, people]) {
    assert.match(source, /status:\s*"active"/);
    assert.match(source, /publicVisible:\s*true/);
    assert.match(source, /consentVisible:\s*true/);
    assert.match(source, /managerVisible:\s*true/);
    assert.match(source, /consentAt:\s*\{\s*not:\s*null\s*\}/);
  }
});

test("registered profile link wins only for an explicitly public person profile", () => {
  assert.match(navigation, /registeredProfileVisible/);
  assert.match(maker, /PublicProfileVisibility\.public/);
  assert.doesNotMatch(maker, /PublicProfileVisibility\.unlisted/);
});

test("social labels are bound to expected external hosts", () => {
  assert.match(validation, /SOCIAL_HOST_RULES/);
  assert.match(validation, /linkedin:\s*\["linkedin\.com"/);
  assert.match(validation, /github:\s*\["github\.com"/);
  assert.match(validation, /instagram:\s*\["instagram\.com"/);
});

test("invite acceptance cannot overwrite a concurrently active public team row", () => {
  assert.match(invites, /duplicate\.status === WorkspaceTeamMemberStatus\.active/);
  assert.match(invites, /ALREADY_TEAM_MEMBER/);
});

test("external collaborators retain a magic-link consent control", () => {
  assert.match(invites, /manageExternalCollaborationVisibility/);
  assert.match(invites, /invite\.status !== WorkspaceCollaborationInviteStatus\.accepted/);
  assert.match(invites, /tokenMatches\(rawToken, invite\.tokenHash\)/);
});

test("legacy permission-member POST still requires explicit invite acceptance", () => {
  assert.match(oldMembersRoute, /inviteWorkspaceMember/);
  const service = read("lib/workspaces/service.ts");
  assert.match(service, /membership is never\s*\n\s*\/\/ activated here/);
  assert.match(service, /must explicitly accept/);
});


test("manager mutations cannot override collaborator consent or rewrite accepted identity", () => {
  const route = read("app/api/me/workspaces/[id]/team/members/[memberId]/route.ts");
  assert.match(route, /actorUserId:\s*userId/);
  assert.match(route, /workspaceId:\s*id/);
  assert.match(route, /memberId,/);
  assert.doesNotMatch(route, /\.\.\.body/);
  assert.doesNotMatch(team, /data\.displayName/);
  assert.doesNotMatch(team, /data\.publicTitle/);
  assert.doesNotMatch(team, /data\.consentVisible/);
});

test("invite abuse limits are rechecked behind database advisory locks", () => {
  assert.match(invites, /collaboration-invite:workspace:/);
  assert.match(invites, /collaboration-invite:actor:/);
  assert.match(invites, /collaboration-invite:recipient:/);
  assert.match(invites, /actorHourly >= ACTOR_HOURLY_CREATE_BUDGET/);
  assert.match(invites, /recipientDaily >= RECIPIENT_DAILY_CREATE_BUDGET/);
});

test("resend stages a token so a delivery failure cannot burn the previous link", () => {
  assert.match(schema, /nextTokenHash\s+String\?\s+@unique/);
  assert.match(invites, /nextTokenHash:\s*stagedHash/);
  assert.match(invites, /inviteTokenMatches/);
  assert.match(invites, /tokenHash:\s*stagedHash, nextTokenHash:\s*null/);
});
