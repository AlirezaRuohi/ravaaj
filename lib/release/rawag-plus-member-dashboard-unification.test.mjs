import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../../"+path, import.meta.url), "utf8");
test("dashboard's desktop and mobile Plus links use one dedicated hub", () => {
 const shell = read("components/dashboard/DashboardShell.tsx");
 assert.ok(shell.includes('href: "/me/plus"'));
 assert.ok(!shell.includes('href: "/me/revenue?view=pro"'));
 assert.ok(shell.includes('url.pathname === "/me/plus" ? "workspaceId" : "workspace"'));
 assert.ok(shell.includes('searchParams.get("workspaceId") || searchParams.get("workspace")'));
 assert.ok(read("app/(dashboard)/me/revenue/page.tsx").includes('params.view === "pro"'));
});
test("personal Plus dashboard displays all plan keys and shared service catalog", () => {
 const c = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
 assert.ok(c.includes('"free", "discover", "growth", "peak"'));
 assert.ok(c.includes("PLUS_ADDONS.filter"));
 assert.ok(c.includes("PLUS_ADDON_CATEGORIES.map"));
 assert.ok(c.includes("RawagSelect"));
 assert.ok(c.includes("در دست اقدام"));
 assert.ok(c.includes("standaloneSaleEnabled"));
 assert.ok(c.includes("fulfillmentReady"));
 assert.ok(!read("app/(dashboard)/me/plus/page.tsx").includes("PlusStoreClient"));
});
test("hub uses server-side approved prices, real subscriptions, preserves noindex", () => {
 const p=read("app/(dashboard)/me/plus/page.tsx");
 assert.ok(p.includes("prisma.plusV2Price.findMany"));
 assert.ok(p.includes("prisma.plusV2AddonPrice.findMany"));
 assert.ok(p.includes("prisma.plusV2Subscription.findMany"));
 assert.ok(p.includes("resolvePlusV2Access"));
 assert.ok(p.includes("approvedAt: { not: null }"));
 assert.ok(p.includes("index: false"));
});
