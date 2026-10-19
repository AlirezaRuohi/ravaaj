import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const page = read("app/pricing/page.tsx");
const client = read("app/pricing/PlusStoreClient.tsx");
const css = read("app/pricing/plus-store.module.css");
const adminApi = read("app/api/admin/rawag-plus/addons/route.ts");
const adminUI = read("app/admin/rawag-plus/addons/PlusAddonAdminClient.tsx");
const store = read("lib/revenue/plus-public-addon-controls.ts");
const adminLink = read("app/admin/rawag-plus/RawagPlusAdminClient.tsx");
const redirects = read("next.config.ts");

test("Pricing is the only canonical public plan path and is not advertised by navigation", () => {
  assert.ok(page.includes("readPlusPublicAddonStates"));
  assert.ok(page.includes("dynamic = \"force-dynamic\""));
  assert.ok(page.includes("index: false"));
  assert.ok(redirects.includes('source: "/rawag-plus-preview", destination: "/pricing"'));
  assert.ok(!read("components/layout/PublicHeader.tsx").includes('href="/pricing"'));
  assert.ok(!read("app/sitemap.ts").includes("/pricing"));
});
test("public catalog controls are persisted with no new migration", () => {
  assert.ok(store.includes("prisma.adminRecord.findMany"));
  assert.ok(store.includes("ADDON_CONTROL_ENTITY"));
  assert.match(store, /const visible = value\.visible !== false/);
  assert.match(store, /const enabled = value\.enabled !== false/);
  assert.match(store, /const deliveryReady = value\.deliveryReady === true/);
  assert.match(store, /PLUS_ADDON_CHECKOUT_READY = false/);
  assert.match(store, /orderable: value\.orderable === true && enabled && deliveryReady && PLUS_ADDON_CHECKOUT_READY/);
  assert.ok(adminApi.includes('hasPermission(session, "settings.manage")'));
  assert.ok(adminApi.includes("isSameOriginMutation(request)"));
  assert.ok(adminApi.includes("consumeRateLimit"));
  assert.ok(adminApi.includes("appendAdminAudit(tx"));
  assert.ok(adminApi.includes("STALE_VERSION"));
  assert.ok(adminApi.includes("validAddonId"));
  assert.ok(adminUI.includes('href="/admin/rawag-plus"'));
  assert.ok(adminUI.includes('type="checkbox"'));
  assert.ok(adminLink.includes('href="/admin/rawag-plus/addons"'));
});
test("filters never remount cards and images are stable across card and dialog", () => {
  assert.ok(client.includes("publicAddons.map((addon)"));
  assert.ok(client.includes("hidden={!matchingAddonIds.has(addon.id)}"));
  assert.ok(client.includes("hidden={filteredAddons.length === 0}"));
  assert.ok(css.includes(".addonGrid[hidden], .addonCard[hidden]"));
  assert.ok(client.includes('loading="lazy" unoptimized'));
  assert.ok(client.includes('loading="eager" unoptimized'));
  assert.equal((client.match(/sizes="160px"/g) || []).length, 2);
  assert.ok(client.includes("disabled={!enabled}"));
});
test("checkout remains closed and no real payment provider is configured by pricing UI", () => {
  assert.ok(client.includes("فروش این خدمت هنوز فعال نیست."));
  assert.ok(client.includes("ثبت سفارش فعلاً غیرفعال"));
  assert.ok(client.includes("خرید فعلاً غیرفعال است"));
  assert.ok(!adminApi.includes("payment.create"));
  assert.ok(!client.includes("fetch(\"/api/payments"));
});
