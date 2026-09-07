import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const dashboard = fs.readFileSync("app/(dashboard)/me/MeDashboardClient.tsx", "utf8");
const identityPage = fs.readFileSync("app/(dashboard)/me/workspaces/WorkspaceManagementClient.tsx", "utf8");
const workspaceRoute = fs.readFileSync("app/api/me/workspaces/route.ts", "utf8");
const activeRoute = fs.readFileSync("app/api/me/workspaces/active/route.ts", "utf8");
const identityModel = fs.readFileSync("lib/workspaces/identity.ts", "utf8");

test("dashboard keeps acting identity out of the topbar and exposes it in the sidebar", () => {
  assert.doesNotMatch(dashboard, /WorkspaceSwitcher/);
  assert.match(dashboard, /href="\/me\/workspaces"/);
  assert.match(dashboard, /title="حساب‌ها و مجموعه‌ها"/);
});

test("workspace page separates inspection from explicit active identity selection", () => {
  assert.doesNotMatch(identityPage, /WorkspaceSwitcher/);
  assert.match(identityPage, /هویت فعال/);
  assert.match(identityPage, /فعالیت با این هویت/);
  assert.match(identityPage, /مجموعه‌های من/);
  assert.match(identityPage, /همکاری‌های من/);
  assert.match(identityPage, /switchActiveIdentity/);
});

test("workspace api derives relationship and capabilities server-side", () => {
  assert.match(workspaceRoute, /workspaceIdentityRelationship/);
  assert.match(workspaceRoute, /workspaceIdentityCapabilities/);
  assert.match(identityModel, /manageContent/);
  assert.match(identityModel, /manageFinance/);
  assert.match(identityModel, /manageMembers/);
  assert.match(identityModel, /manageSettings/);
});

test("creating or joining a workspace cannot silently become acting identity", () => {
  const postHandler = workspaceRoute.slice(workspaceRoute.indexOf("export async function POST"));
  assert.doesNotMatch(postHandler, /setActiveWorkspaceCookie\(workspace\.id\)/);
  assert.match(activeRoute, /getWorkspaceMembership\(userId, workspaceId\)/);
  assert.match(activeRoute, /membership\.status !== "active"/);
  assert.match(activeRoute, /setActiveWorkspaceCookie\(workspaceId\)/);
});
