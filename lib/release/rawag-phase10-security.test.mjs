import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("phase 10 validates Prisma schema before compilation and runs real security unit cases", () => {
  const script = read("scripts/vercel-build.mjs");
  const pkg = JSON.parse(read("package.json"));
  assert.match(script, /run\(executable\("prisma"\), \["validate"\]\)/);
  assert.ok(script.indexOf('["validate"]') < script.indexOf('["generate"]'));
  assert.ok(script.indexOf('["validate"]') < script.indexOf('["test:unit"]'));
  assert.match(pkg.scripts["test:unit"], /yarn test:security/);
  assert.match(pkg.scripts["test:security"], /csv\.test\.ts/);
});

test("phase 10 prevents cross-site admin gateway mutations in POST PATCH DELETE", () => {
  const source = read("app/api/admin/payment-gateways/route.ts");
  assert.match(source, /import \{ isSameOriginMutation \}/);
  for (const verb of ["POST", "PATCH", "DELETE"]) {
    const pattern = new RegExp('export async function ' + verb + '\\(request: Request\\) \\{\\s+if \\(!isSameOriginMutation\\(request\\)\\) return NextResponse\\.json\\([\\s\\S]*?status: 403');
    assert.match(source, pattern);
  }
  assert.match(source, /requireSettingsAdmin\(\)/);
  assert.match(source, /hasPermission\(session, "settings\.manage"\)/);
  assert.match(source, /writeAdminAudit/);
  assert.match(source, /gatewayProviderImplemented\(provider\)/);
  assert.doesNotMatch(source, /active && !gatewayProviderImplemented\(provider\) \? true/);
});

test("phase 10 escapes spreadsheet formulas and preserves private authorized CSV delivery", () => {
  const exportRoute = read("app/api/me/products/[slug]/analytics/export/route.ts");
  const csv = read("lib/security/csv.ts");
  assert.match(exportRoute, /import \{ csvCell \}/);
  assert.match(exportRoute, /row\.map\(csvCell\)/);
  assert.match(exportRoute, /getSessionUserId\(\)/);
  assert.match(exportRoute, /canExportMakerAnalytics\(analytics\.access\)/);
  assert.match(exportRoute, /Cache-Control": "private, no-store/);
  assert.match(exportRoute, /X-Content-Type-Options": "nosniff"/);
  assert.match(csv, /protectedText/);
  assert.match(csv, /\[=\+\\-@\]/);
});

test("phase 10 has a real executable external smoke, not an invented result", () => {
  const script = read("scripts/phase10-http-smoke.mjs");
  assert.match(script, /PHASE10_SMOKE_BASE_URL is required/);
  assert.match(script, /redirect: "manual"/);
  assert.match(script, /\/pricing/);
  assert.match(script, /\/robots\.txt/);
  assert.match(script, /\/sitemap\.xml/);
  assert.match(script, /\/api\/admin\/payment-gateways/);
  assert.match(script, /\/api\/me\/revenue\/plus-v2\/subscriptions/);
  assert.match(script, /\/api\/me\/products\/phase10-nonexistent\/analytics\/export/);
  assert.match(script, /process\.exitCode = 1/);
});
