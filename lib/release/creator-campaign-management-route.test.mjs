import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("old standalone management URLs redirect into the authenticated dashboard and preserve workspace", () => {
  const page = read("app/(dashboard)/me/hamrahi/[slug]/page.tsx");
  const layout = read("app/(dashboard)/layout.tsx");
  assert.match(page, /new URLSearchParams\(\{ view: "campaigns" \}\)/);
  assert.match(page, /destination\.set\("manage", slug\.trim\(\)\)/);
  assert.match(page, /destination\.set\("workspace", workspace\.trim\(\)\)/);
  assert.match(page, /redirect\(`\/me\?\$\{destination\.toString\(\)\}`\)/);
  assert.match(layout, /getCurrentUser\(\)/);
});

test("all dashboard campaign management entry links use the same owner-scoped dashboard view", () => {
  const panel = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  assert.match(panel, /new URLSearchParams\(\{ view: "campaigns", manage: slug \}\)/);
  assert.match(panel, /query\.set\("workspace", workspaceId\)/);
  assert.equal((panel.match(/href=\{manageHref\(c\.slug\)\}/g) ?? []).length, 5);
  assert.doesNotMatch(panel, /href=\{`\/me\/hamrahi\/\$\{encodeURIComponent\(c\.slug\)\}/);
  assert.match(panel, /managedCampaign = campaigns\.find\(\(campaign\) => campaign\.slug === manageSlug\)/);
  assert.match(panel, /if \(!loading && !loadError && managedCampaign\)/);
  assert.match(panel, /این همراهی در فهرست قابل مدیریت این هویت پیدا نشد/);
  assert.match(panel, /<CampaignManageDetail/);
});

test("management actions and workspace-scoped campaign collection remain intact", () => {
  const panel = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const api = read("app/api/me/campaigns/route.ts");
  assert.match(panel, /onEdit=\{\(\) => window\.location\.assign\(editQuery\(managedCampaign\.slug\)\)\}/);
  assert.match(panel, /onDelete=\{\(\) => setConfirmDel\(managedCampaign\)\}/);
  assert.match(panel, /<CampaignOwnerOperations campaign=\{item\}/);
  assert.match(api, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(api, /canManageWorkspaceContent\(activeMembership\.role\)/);
  assert.match(api, /getCreatorCampaignDashboardItems\(userId, \{/);
});
