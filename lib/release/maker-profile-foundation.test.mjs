import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const schema = read("prisma/schema.prisma");
const originalMigration = read("prisma/migrations/20260901043000_maker_public_profile_foundation/migration.sql");
const hardeningMigration = read("prisma/migrations/20260901053000_maker_public_profile_foundation_hardening/migration.sql");
const migration = `${originalMigration}\n${hardeningMigration}`;
const validation = read("lib/public-profiles/validation.ts");
const navigation = read("lib/public-profiles/navigation.ts");
const docs = read("docs/maker-profile-foundation.md");

test("maker public profile models stay separate from authorization membership", () => {
  assert.match(schema, /model UserPublicProfile\s*\{/);
  assert.match(schema, /model WorkspacePublicProfile\s*\{/);
  assert.match(schema, /model WorkspaceTeamMember\s*\{/);
  assert.match(schema, /role\s+WorkspaceMemberRole\s+@default\(content\)/);
  const teamModel = schema.match(/model WorkspaceTeamMember\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  const workspaceMemberModel = schema.match(/model WorkspaceMember\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.doesNotMatch(teamModel, /WorkspaceMemberRole|workspaceMemberId|workspaceMember\s/);
  assert.doesNotMatch(workspaceMemberModel, /publicTeamMember/);
  assert.match(docs, /no foreign key to `WorkspaceMember`/i);
});

test("public profiles are opt-in and do not contain private identity fields", () => {
  const userModel = schema.match(/model UserPublicProfile\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  const makerModel = schema.match(/model WorkspacePublicProfile\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(userModel, /visibility\s+PublicProfileVisibility\s+@default\(private\)/);
  assert.match(makerModel, /visibility\s+PublicProfileVisibility\s+@default\(private\)/);
  for (const privateField of ["phone", "email", "address", "postalCode", "lastLoginAt", "riskLevel", "nationalId", "iban"]) {
    assert.doesNotMatch(userModel, new RegExp(`\\b${privateField}\\b`));
  }
});

test("team consent invariants are enforced in schema defaults and database constraints", () => {
  const model = schema.match(/model WorkspaceTeamMember\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(model, /consentVisible\s+Boolean\s+@default\(false\)/);
  assert.match(model, /managerVisible\s+Boolean\s+@default\(true\)/);
  assert.match(model, /status\s+WorkspaceTeamMemberStatus\s+@default\(pending\)/);
  assert.match(model, /consentAt\s+DateTime\?/);
  assert.match(schema, /enum WorkspaceTeamMemberStatus\s*\{[\s\S]*?expired[\s\S]*?\}/);
  assert.match(migration, /workspace_team_members_registered_identity_check/);
  assert.match(migration, /workspace_team_members_active_consent_check/);
  assert.match(migration, /workspace_team_members_public_visibility_check/);
  assert.match(migration, /workspace_team_members_public_order_check/);
  assert.doesNotMatch(migration, /INSERT INTO "workspace_team_members"/);
});

test("external profile URLs are constrained to public HTTP(S) without server-side fetching", () => {
  assert.match(validation, /url\.protocol !== "http:" && url\.protocol !== "https:"/);
  assert.match(validation, /isUnsafePublicHostname/);
  assert.match(validation, /localhost/);
  assert.match(validation, /192 && b === 168/);
  assert.match(validation, /url\.username \|\| url\.password/);
  assert.doesNotMatch(validation, /\bfetch\s*\(/);
  assert.doesNotMatch(navigation, /\bfetch\s*\(/);
  assert.match(docs, /never fetched server-side/i);
});

test("public text strips control and bidi override characters while preserving Persian text", () => {
  assert.match(validation, /unsafeBidiControls/);
  assert.match(validation, /\\u202A-\\u202E\\u2066-\\u2069/);
  assert.match(validation, /toLocaleLowerCase\("fa-IR"\)/);
});

test("registered collaborators resolve to Ravaj profiles before external portfolio links", () => {
  const internalPos = navigation.indexOf('kind: "internal"');
  const portfolioPos = navigation.indexOf('kind: "portfolio"');
  const websitePos = navigation.indexOf('kind: "website"');
  assert.ok(internalPos >= 0 && portfolioPos > internalPos && websitePos > portfolioPos);
  assert.match(navigation, /username && input\.registeredProfilePublic/);
  assert.match(navigation, /\/people\/\$\{encodeURIComponent\(username\)\}/);
});

test("released foundation migration stays immutable and hardening is forward-only", () => {
  assert.match(originalMigration, /workspaceMemberId/);
  assert.match(originalMigration, /DEFAULT 'public'/);
  assert.match(hardeningMigration, /ALTER COLUMN "visibility" SET DEFAULT 'private'/);
  assert.match(hardeningMigration, /DROP COLUMN "workspaceMemberId"/);
  assert.match(hardeningMigration, /ADD VALUE 'expired'/);
  assert.doesNotMatch(hardeningMigration, /IF NOT EXISTS|duplicate_object|DROP CONSTRAINT IF EXISTS/i);
});


test("account merges preserve foundation public-profile state", () => {
  const accountMerge = read("lib/auth/account-merge.ts");
  assert.match(accountMerge, /mergePublicProfileAndTeamState/);
  assert.match(accountMerge, /tx\.userPublicProfile/);
  assert.match(accountMerge, /tx\.workspaceTeamMember/);
  assert.match(accountMerge, /visibility: targetProfile\.visibility/);
});
