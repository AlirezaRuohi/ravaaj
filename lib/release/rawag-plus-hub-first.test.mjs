import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("plus menu goes to the real pricing and account dashboard",()=>{
  assert.ok(read("app/(dashboard)/me/MeDashboardClient.tsx").includes('href: "/me/plus"'));
  const hub=read("app/(dashboard)/me/plus/page.tsx");
  assert.ok(hub.includes("PlusDashboardClient"));
  assert.ok(!hub.includes("PlusStoreClient"));
  assert.ok(hub.includes("prisma.plusV2Price.findMany"));
  assert.ok(hub.includes("prisma.plusV2Subscription.findMany"));
  assert.ok(hub.includes("readPlusPublicAddonStates"));
});
test("the generic service request is optional and legacy blank descriptions are readable",()=>{
  assert.ok(read("app/api/me/services/route.ts").includes('description: z.string().trim().max(2500).default("")'));
  assert.ok(read("lib/revenue/plus-service-orders.ts").includes('typeof v.description !== "string"'));
  assert.ok(!read("app/(dashboard)/me/services/ServiceOrdersClient.tsx").includes("minLength={20} required"));
});
test("promotion purchase rechecks publication status on the server",()=>{
  const api=read("app/api/me/revenue/promotions/route.ts");
  assert.ok(api.includes('product.status !== "published"'));
  assert.ok(api.includes("assertRevenueFinanceRole"));
});
