import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 6 pins growth reads and mutations to the selected workspace", async () => {
  const api = await read("app/api/me/products/[slug]/growth/route.ts");
  const page = await read("app/(dashboard)/me/products/[slug]/growth/page.tsx");
  const service = await read("lib/revenue/growth-tools.ts");

  assert.match(api, /searchParams\.get\("workspaceId"\)/);
  assert.match(api, /requestedWorkspaceId: requestedWorkspaceId\(request\)/);
  assert.match(page, /searchParams: Promise/);
  assert.match(page, /getGrowthToolsForManager\(userId, slug, workspaceId \|\| null\)/);
  assert.match(service, /WORKSPACE_MISMATCH/);
  assert.match(service, /ROLE_FORBIDDEN/);
  assert.match(service, /getWorkspaceMembership\(userId, workspaceId\)/);
  assert.doesNotMatch(service, /getActiveWorkspaceForUser/);
});

test("phase 6 exposes truthful plan quota schema and sales gates", async () => {
  const client = await read("app/(dashboard)/me/products/[slug]/growth/GrowthToolsClient.tsx");
  const service = await read("lib/revenue/growth-tools.ts");

  assert.match(service, /reason: "plan"/);
  assert.match(service, /reason: "quota"/);
  assert.match(service, /reason: "schema"/);
  assert.match(service, /usage: \{ feedbackForms: null, performanceAlerts: null, specialOffers: null \}/);
  assert.match(service, /buildRevenuePlanCatalog/);
  assert.match(client, /initial\.purchase\.saleAllowed/);
  assert.match(client, /خرید رواج پلاس فعلاً در دسترس نیست/);
  assert.match(client, /gate\.canCreateActive/);
  assert.match(client, /activationBlocked/);
  assert.match(client, /داده قبلی حذف نمی‌شود/);
});

test("phase 6 keeps growth tools discoverable next to managed products", async () => {
  const overview = await read("components/dashboard/DashboardOverview.tsx");
  assert.match(overview, /href=\{product\.growthHref\}/);
  assert.match(overview, /ابزارهای رشد/);
  assert.match(overview, /selectedProduct\.growthHref/);
});
