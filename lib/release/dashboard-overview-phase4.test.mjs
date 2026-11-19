import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 4 overview is workspace-scoped and action-oriented", async () => {
  const overview = await read("components/dashboard/DashboardOverview.tsx");
  const route = await read("app/api/me/dashboard-overview/route.ts");
  const data = await read("lib/dashboard/overview.ts");

  assert.match(overview, /نمای کلی/);
  assert.match(overview, /محصولات منتشرشده/);
  assert.match(overview, /در انتظار بررسی/);
  assert.match(overview, /نیازمند اقدام/);
  assert.match(overview, /محصولات این فضا/);
  assert.match(overview, /مصرف امکانات/);
  assert.match(overview, /fetchDashboardJson<OverviewPayload>/);
  assert.match(overview, /تلاش دوباره/);
  assert.match(overview, /contentError/);
  assert.match(overview, /selectedProductSlug/);
  assert.match(overview, /گالری محصول/);
  assert.match(overview, /پیشنهاد ویژه فعال/);
  assert.match(overview, /MiB/);
  assert.match(overview, /GiB/);
  assert.doesNotMatch(overview, /درآمد تخمینی|درصد موفقیت|امتیاز پیشرفت/);

  assert.match(route, /searchParams\.get\("workspaceId"\)/);
  assert.match(route, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(route, /canManageWorkspaceContent\(membership\.role\)/);
  assert.match(route, /getWorkspaceQuotaUsage\(workspaceId\)/);
  assert.match(route, /getWorkspaceEntitlementState\(workspaceId\)/);
  assert.match(route, /resolvePublisherIdentity\(workspaceId\)/);
  assert.match(route, /loadDashboardOverviewContent/);

  assert.match(data, /seenAt: null/);
  assert.match(data, /activeSpecialOffers/);
  assert.match(data, /galleryImagesUsed/);
  assert.match(data, /ReviewStatus\.rejected/);
  assert.match(data, /ReviewStatus\.paused/);
  assert.match(data, /type: "support"/);
  assert.doesNotMatch(data, /publishedProducts:\s*0/);
  assert.doesNotMatch(data, /pendingReviewProducts:\s*0/);
});

test("phase 4 keeps selected identity across dashboard navigation", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const switcher = await read("components/workspaces/WorkspaceSwitcher.tsx");
  const selector = await read("components/identity/PublisherIdentitySelector.tsx");
  const shell = await read("components/dashboard/DashboardShell.tsx");

  // Identity persistence is a routing invariant, not a requirement on the
  // presentation component used for the dashboard overview.
  assert.match(dashboard, /function ForMeDashboardPanel/);
  const navigation = await read("lib/dashboard/navigation.ts");
  assert.match(navigation, /current\.searchParams\.get\("workspace"\)/);
  assert.match(navigation, /target\.searchParams\.set\("workspace", workspace\)/);
  assert.match(switcher, /فعالیت به نام…/);
  assert.match(switcher, /params\.set\("workspace", workspaceId\)/);
  assert.match(switcher, /return pathname \+ \(query \? "\?" \+ query : ""\)/);
  assert.match(selector, /preferredWorkspaceId = searchParams\.get\("workspace"\)/);
  assert.match(selector, /allowed\.find\(\(item\) => item\.id === preferredWorkspaceId\)/);
  assert.match(shell, /searchParams\.get\("workspace"\)/);
  assert.match(shell, /url\.searchParams\.set\("workspace", workspaceId\)/);
  assert.match(shell, /href=\{resolveDashboardHref\(item\.href, workspaceId\)\}/);
});

test("phase 4 product management reads only the explicitly authorized workspace", async () => {
  const route = await read("app/api/me/products/route.ts");
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(route, /requestedWorkspaceId/);
  assert.match(route, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(route, /canManageWorkspaceContent\(activeMembership\.role\)/);
  assert.match(route, /status: 403/);

  assert.match(dashboard, /useDashboardResourceState\("\/api\/me\/products", EMPTY_PRODUCTS, decodeDashboardProducts, 30_000, workspaceId\)/);
  assert.match(await read("lib/dashboard/resource-context.tsx"), /data\.workspaceId !== workspaceId/);
  assert.match(dashboard, /requestedProductTab/);
  assert.match(dashboard, /requestedProductSlug/);
  assert.match(dashboard, /errorMessage: productsError/);
  assert.match(dashboard, /resource\.reload\(\)/);
});

test("phase 4 feedback seen state is additive and indexed", async () => {
  const schema = await read("prisma/schema.prisma");
  const migration = await read("prisma/migrations/20261001235000_dashboard_overview_phase4_completion/migration.sql");
  const growth = await read("lib/revenue/growth-tools.ts");

  assert.match(schema, /seenAt\s+DateTime\?/);
  assert.match(schema, /@@index\(\[formId, seenAt, createdAt\]\)/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "seenAt"/);
  assert.match(growth, /markGrowthFeedbackSeenForManager/);
  assert.match(growth, /seenAt: new Date\(\)/);
});
