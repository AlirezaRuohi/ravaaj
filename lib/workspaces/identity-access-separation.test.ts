import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string) {
  return readFileSync(path, "utf8");
}

test("public introduction flow cannot request or create new workspace access", () => {
  const route = source("app/api/me/workspaces/[id]/team/invites/route.ts");
  const manager = source("components/workspaces/PublicTeamManager.tsx");
  const service = source("lib/workspaces/collaboration-invites.ts");

  assert.doesNotMatch(route, /accessRole\s*:/);
  assert.doesNotMatch(manager, /accessRole/);
  assert.match(service, /accessRole:\s*null/);
});

test("internal access invitation asks only for recipient and role", () => {
  const manager = source("components/workspaces/WorkspaceAccessManager.tsx");
  const route = source("app/api/me/workspaces/[id]/members/route.ts");

  assert.match(manager, /identifier/);
  assert.match(manager, /role/);
  assert.doesNotMatch(manager, /publicTitle|publicBio|portfolioUrl/);
  assert.doesNotMatch(route, /publicTitle|publicBio|portfolioUrl|displayName/);
});

test("legacy members view has one canonical identity destination", () => {
  const page = source("app/(dashboard)/me/workspaces/page.tsx");
  assert.match(page, /first\(params\.view\) === "members"/);
  assert.match(page, /#access-members/);
  assert.doesNotMatch(page, />\s*همکاران و دسترسی‌ها\s*</);
});

test("dashboard navigation no longer exposes a separate collaborators entry", () => {
  const shell = source("components/dashboard/DashboardShell.tsx");
  assert.doesNotMatch(shell, /همکاران و دسترسی‌ها/);
  assert.doesNotMatch(shell, /\/me\/workspaces\?view=members/);
});

test("member revocation is scoped to the selected identity and protects owners", () => {
  const service = source("lib/workspaces/access-management.ts");
  assert.match(service, /id:\s*input\.memberId,\s*workspaceId:\s*input\.workspaceId/);
  assert.match(service, /WORKSPACE_OWNER_PROTECTED/);
  assert.match(service, /status:\s*"revoked"/);
});
