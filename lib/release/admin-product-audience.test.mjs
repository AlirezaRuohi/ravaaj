import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audienceApi = readFileSync(new URL("../../app/api/admin/products/[id]/analytics/audience/route.ts", import.meta.url), "utf8");
const audienceUi = readFileSync(new URL("../../app/admin/_components/AdminProductAudience.tsx", import.meta.url), "utf8");
const detailUi = readFileSync(new URL("../../app/admin/_components/ProductAdminClient.tsx", import.meta.url), "utf8");
const roles = readFileSync(new URL("../auth/admin-rbac.ts", import.meta.url), "utf8");

test("product detail exposes real audience identities and separate reaction filters", () => {
  assert.match(detailUi, /<AdminProductAudience productId=\{product\.id\} initialType=\{audienceType\}/);
  assert.match(audienceUi, /\/api\/admin\/products\//);
  assert.match(audienceUi, /type: "reaction"|value: "reaction"/);
  assert.match(audienceUi, /value: "follow"/);
  assert.match(audienceUi, /value: "vote"/);
  assert.match(audienceUi, /value: "support"/);
  assert.match(audienceUi, /href=\{"\/admin\/users\/" \+ encodeURIComponent\(item\.user\.id\)\}/);
});

test("audience endpoint enforces scoped authorization without optional analytics feature gate", () => {
  assert.match(audienceApi, /getAdminSession\(\)/);
  assert.match(audienceApi, /hasPermission\(session, "view\.audience\.products"\)/);
  assert.match(audienceApi, /hasPermission\(session, "products\.view"\)/);
  assert.doesNotMatch(audienceApi, /productAnalyticsAdminEnabled/);
  assert.match(audienceApi, /ei\."productId" IS NULL AND ei\."slug" = \$\{product\.slug\}/);
  assert.match(audienceApi, /FROM "reactions" r/);
  assert.match(audienceApi, /COUNT\(DISTINCT "userId"\)/);
  assert.match(audienceApi, /total: Number\(summary\[0\]\?\.total/);
});

test("content-managing admin roles receive only the named audience permission", () => {
  assert.match(roles, /admin: \["queues\.view", "view\.analytics\.products", "view\.audience\.products"/);
  assert.match(roles, /"ادمین محتوا": \["queues\.view", "view\.analytics\.products", "view\.audience\.products"/);
});
