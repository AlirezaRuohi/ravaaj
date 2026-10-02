import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 7 dashboard shell exposes accessible mobile navigation and safe areas", async () => {
  const shell = await read("components/dashboard/DashboardShell.tsx");
  const css = await read("app/globals.css");

  assert.match(shell, /ناوبری اصلی موبایل/);
  assert.match(shell, /نمای کلی/);
  assert.match(shell, /محصولات/);
  assert.match(shell, /گفت‌وگوها/);
  assert.match(shell, /<span>بیشتر<\/span>/);
  assert.match(shell, /role="dialog"/);
  assert.match(shell, /aria-modal="true"/);
  assert.match(shell, /env\(safe-area-inset-bottom\)/);
  assert.match(shell, /lastMobileTriggerRef/);
  assert.match(shell, /event\.key === "Escape"/);
  assert.match(shell, /resolveDashboardHref\(item\.href, workspaceId\)/);

  assert.match(css, /@media \(max-width: 1023px\)/);
  assert.match(css, /font-size: 16px !important/);
  assert.match(css, /min-height: 44px/);
});

test("phase 7 converts dense mobile surfaces instead of requiring page-wide horizontal scroll", async () => {
  const revenue = await read("app/(dashboard)/me/revenue/RevenueCenterClient.tsx");
  const growth = await read("app/(dashboard)/me/products/[slug]/growth/GrowthToolsClient.tsx");

  assert.match(revenue, /space-y-3 md:hidden/);
  assert.match(revenue, /hidden overflow-x-auto md:block/);
  assert.match(revenue, /break-all/);

  assert.doesNotMatch(growth, /grid grid-cols-2 gap-2/);
  assert.match(growth, /grid gap-2 sm:grid-cols-2/);
  assert.match(growth, /text-base.*sm:text-xs/);
  assert.match(growth, /min-h-11.*فعال‌سازی/s);
});

test("phase 7 wizard actions and overview CTAs stay reachable on narrow screens", async () => {
  const overview = await read("components/dashboard/DashboardOverview.tsx");
  const product = await read("components/creator/ProductSubmitForm.tsx");
  const need = await read("components/needs/NeedSubmitForm.tsx");
  const campaign = await read("components/creator/CampaignSubmitForm.tsx");

  assert.match(overview, /grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto/);
  assert.match(product, /h-12 w-full.*sm:w-auto/);
  assert.match(need, /h-12 w-full.*sm:w-auto/);
  assert.match(campaign, /h-12 w-full.*sm:w-auto/);
});

test("phase 7 browser matrix covers required remediation widths", async () => {
  const spec = await read("tests/mobile/dashboard-mobile.spec.ts");
  const fixture = await read("app/e2e-fixtures/dashboard-mobile/page.tsx");
  const nextConfig = await read("next.config.ts");
  assert.match(spec, /\/e2e-fixtures\/dashboard-mobile/);
  assert.doesNotMatch(spec, /\/__e2e\//);
  assert.match(fixture, /DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true"/);
  assert.match(fixture, /notFound\(\)/);
  for (const width of [320, 390, 768, 1440]) {
    assert.match(spec, new RegExp(`width: ${width}\\b`));
  }
  assert.match(spec, /documentScrollWidth/);
  assert.match(spec, /fontSize/);
  assert.match(spec, /fixture-last-action/);
  assert.match(spec, /toBeFocused/);
  assert.match(spec, /broken-image-fallback/);
  assert.match(spec, /getAttribute\("dir"\)/);
  assert.match(spec, /addStyleTag\(\{ content: "html \{ zoom: 2; \}" \}\)/);
  assert.match(spec, /name: "بستن منو", exact: true/);
  assert.match(nextConfig, /DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true"/);
  assert.match(nextConfig, /devIndicators: false/);
});
