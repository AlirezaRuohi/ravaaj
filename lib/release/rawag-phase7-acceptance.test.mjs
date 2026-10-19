import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const route = readFileSync(new URL("../../app/api/admin/products/[id]/analytics/audience/route.ts", import.meta.url), "utf8");
const panel = readFileSync(new URL("../../app/admin/_components/AdminProductAudience.tsx", import.meta.url), "utf8");
const receipt = readFileSync(new URL("../../app/(checkout)/payment/receipt/page.tsx", import.meta.url), "utf8");
const owner = readFileSync(new URL("../admin/provisional-owners.ts", import.meta.url), "utf8");

test("phase 7 audience enforces RBAC, server filters and canonical product identity", () => {
  assert.match(route, /getAdminSession\(\)/);
  assert.match(route, /view\.audience\.products/);
  assert.match(route, /products\.view/);
  assert.match(route, /parseAudienceReportRange\(url\.searchParams\)/);
  assert.match(route, /parseAudiencePage\(url\.searchParams\.get\("page"\)\)/);
  assert.match(route, /ei\."productId" IS NULL AND ei\."slug" = \$\{product\.slug\}/);
  assert.match(route, /COUNT\(DISTINCT "userId"\)/);
  assert.match(route, /getProductAnalyticsCoverageSnapshot\(range\)/);
  assert.match(route, /occurredAt: \{ gte: range\.from, lt: range\.to \}/);
});

test("phase 7 UI distinguishes access failures from empty data and keeps mobile access", () => {
  assert.match(panel, /403: "مجوز مشاهده کاربران تعامل‌کننده را نداری\."/);
  assert.match(panel, /404: "محصول موردنظر پیدا نشد\."/);
  assert.match(panel, /role="alert"/);
  assert.match(panel, /md:hidden/);
  assert.match(panel, /md:block/);
});

test("phase 7 receipt is scoped to session user or an authenticated admin", () => {
  assert.match(receipt, /getSessionUserId\(\)/);
  assert.match(receipt, /getPaymentReceipt\(order, \{ userId, isAdmin: Boolean\(admin\) \}\)/);
  assert.match(receipt, /if \(!data\) redirect/);
});

test("phase 7 provisional owner creation never verifies contact details automatically", () => {
  assert.match(owner, /phoneVerified: false/);
  assert.match(owner, /emailVerified: false/);
  assert.match(owner, /claimStatus: "unclaimed"/);
});

const adminAuth = readFileSync(new URL("../auth/admin-auth.ts", import.meta.url), "utf8");

test("phase 7 expired admin sessions do not mutate read-only cookies during page rendering", () => {
  const resolver = adminAuth.slice(adminAuth.indexOf("async function resolveAdminSession("), adminAuth.indexOf("const getAdminSessionCached"));
  assert.match(resolver, /deleteAdminCookieWhenWritable\(store, ADMIN_SESSION_COOKIE\)/);
  assert.doesNotMatch(resolver, /store\.delete\(ADMIN_SESSION_COOKIE\)/);
  assert.match(adminAuth, /import \{ deleteAdminCookieWhenWritable \}/);
});
