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
  assert.ok(store.includes("visible: value.visible !== false"));
  assert.ok(store.includes("enabled: value.enabled !== false"));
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
  assert.ok(client.includes("فروش و پرداخت هنوز فعال نیست"));
  assert.ok(client.includes("ثبت درخواست این خدمت (بدون پرداخت)"));
  assert.ok(client.includes("/me/services?service="));
  assert.ok(client.includes("بررسی روش‌های پرداخت و وضعیت فعال‌سازی"));
  assert.ok(client.includes("فعلاً امکان خرید وجود ندارد"));
  assert.ok(read("app/api/me/revenue/plus-v2/quote/route.ts").includes("PLUS_V2_CHECKOUT_DISABLED"));
  assert.ok(!adminApi.includes("payment.create"));
  assert.ok(!client.includes("fetch(\"/api/payments"));
});

test("service dialog clears the finished closing animation before it can hide the next open", () => {
  assert.ok(client.includes("if (dialog.open) dialog.close();"));
  assert.ok(client.includes("animation.cancel();"));
  assert.ok(client.includes("closeAnimationRef.current = null;"));
  assert.ok(client.includes("void animation.finished.then(finishClose, finishClose)"));
  assert.ok(client.includes("onClose={() => { closeAnimationRef.current?.cancel();"));
});

test("service search stays beside the categories and expands toward the left", () => {
  const groupStart = client.indexOf('<div className={styles.searchGroup}>');
  const groupEnd = client.indexOf('</div>', groupStart);
  assert.ok(groupStart > 0);
  assert.ok(client.indexOf("ref={searchToggleRef}", groupStart) < client.indexOf('id="rawag-plus-addon-search-panel"', groupStart));
  assert.ok(client.includes("searchOpen ? styles.searchBoxOpen :"));
  assert.ok(!client.includes('className={styles.searchBox} hidden={!searchOpen}'));
  assert.ok(client.includes("tabIndex={searchOpen ? 0 : -1}"));
  assert.match(css, /\.shopToolbar\s*\{\s*display:\s*flex;/);
  assert.ok(css.includes(".searchBoxOpen {"));
  assert.ok(css.includes("direction: rtl;"));
  assert.ok(css.includes("width: 0;"));
  assert.ok(css.includes("visibility: hidden;"));
  assert.ok(css.includes("transition: width .3s"));
});
