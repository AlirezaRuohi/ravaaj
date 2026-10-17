import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("dashboard has four independent Rawag Plus destinations and preserves workspace", () => {
  const shell = read("components/dashboard/DashboardShell.tsx");
  assert.ok(shell.includes('{ label: "پلن‌ها و اشتراک", href: "/me/plus"'));
  assert.ok(shell.includes('{ label: "خدمات تکی", href: "/me/plus?view=services"'));
  assert.ok(shell.includes('{ label: "امکانات من", href: "/me/plus/usage"'));
  assert.ok(shell.includes('{ label: "پیگیری خدمات", href: "/me/services"'));
  assert.ok(shell.includes('url.pathname.startsWith("/me/plus") || url.pathname === "/me/services"'));
  assert.ok(shell.includes('searchParams.get("workspaceId") || searchParams.get("workspace")'));
  assert.ok(!shell.includes('href: "/me/revenue?view=pro"'));
  assert.ok(read("app/(dashboard)/me/revenue/page.tsx").includes('params.view === "pro"'));
});

test("Plus hub renders plans and services as separate URL-addressable views", () => {
  const page = read("app/(dashboard)/me/plus/page.tsx");
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(page.includes('view={params.view === "services" ? "services" : "plans"}'));
  assert.ok(client.includes('view = "plans"'));
  assert.ok(client.includes('view === "plans" ? ('));
  assert.ok(client.includes("PLUS_ADDONS.filter"));
  assert.ok(client.includes("PLUS_ADDON_CATEGORIES.map"));
  assert.ok(client.includes("RawagSelect"));
  assert.ok(client.includes("standaloneSaleEnabled"));
  assert.ok(client.includes("fulfillmentReady"));
  assert.ok(!page.includes("PlusStoreClient"));
});

test("Plus hub still obtains approved prices and entitlements from the server", () => {
  const page = read("app/(dashboard)/me/plus/page.tsx");
  assert.ok(page.includes("prisma.plusV2Price.findMany"));
  assert.ok(page.includes("prisma.plusV2AddonPrice.findMany"));
  assert.ok(page.includes("prisma.plusV2Subscription.findMany"));
  assert.ok(page.includes("resolvePlusV2Access"));
  assert.ok(page.includes("approvedAt: { not: null }"));
  assert.ok(page.includes("index: false"));
});
