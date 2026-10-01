import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 4 overview is workspace-scoped and action-oriented", async () => {
  const overview = await read("components/dashboard/DashboardOverview.tsx");
  const route = await read("app/api/me/dashboard-overview/route.ts");

  assert.match(overview, /نمای کلی/);
  assert.match(overview, /محصولات منتشرشده/);
  assert.match(overview, /در انتظار بررسی/);
  assert.match(overview, /نیازمند اقدام/);
  assert.match(overview, /محصولات این فضا/);
  assert.match(overview, /مصرف امکانات/);
  assert.match(overview, /fetchDashboardJson<OverviewPayload>/);
  assert.match(overview, /تلاش دوباره/);
  assert.doesNotMatch(overview, /درآمد تخمینی|درصد موفقیت|امتیاز پیشرفت/);

  assert.match(route, /searchParams\.get\("workspaceId"\)/);
  assert.match(route, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(route, /canManageWorkspaceContent\(membership\.role\)/);
  assert.match(route, /getWorkspaceQuotaUsage\(workspaceId\)/);
  assert.match(route, /getWorkspaceEntitlementState\(workspaceId\)/);
  assert.match(route, /resolvePublisherIdentity\(workspaceId\)/);
  assert.match(route, /type: "support"/);
  assert.doesNotMatch(route, /publishedProducts:\s*0/);
  assert.doesNotMatch(route, /pendingReviewProducts:\s*0/);
});

test("phase 4 keeps selected identity across dashboard navigation", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const switcher = await read("components/workspaces/WorkspaceSwitcher.tsx");
  const selector = await read("components/identity/PublisherIdentitySelector.tsx");
  const shell = await read("components/dashboard/DashboardShell.tsx");

  assert.match(dashboard, /return <DashboardOverview \/>/);
  assert.match(dashboard, /currentParams\.get\("workspace"\)/);
  assert.match(dashboard, /nextParams\.set\("workspace", workspaceId\)/);
  assert.match(switcher, /فعالیت به نام…/);
  assert.match(switcher, /params\.set\("workspace", workspaceId\)/);
  assert.match(switcher, /return pathname \+ \(query \? "\?" \+ query : ""\)/);
  assert.match(selector, /preferredWorkspaceId = searchParams\.get\("workspace"\)/);
  assert.match(selector, /allowed\.find\(\(item\) => item\.id === preferredWorkspaceId\)/);
  assert.match(shell, /searchParams\.get\("workspace"\)/);
  assert.match(shell, /url\.searchParams\.set\("workspace", workspaceId\)/);
  assert.match(shell, /href=\{resolvedHref\}/);
});

test("phase 4 product management reads only the explicitly authorized workspace", async () => {
  const route = await read("app/api/me/products/route.ts");
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(route, /requestedWorkspaceId/);
  assert.match(route, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(route, /canManageWorkspaceContent\(activeMembership\.role\)/);
  assert.match(route, /status: 403/);

  assert.match(dashboard, /workspaceId=\$\{encodeURIComponent\(workspaceId\)\}/);
  assert.match(dashboard, /requestedProductTab/);
  assert.match(dashboard, /requestedProductSlug/);
  assert.match(dashboard, /setProductsError/);
  assert.match(dashboard, /productsReloadKey/);
});
