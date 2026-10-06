import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 8 keeps product counts and lifecycle presentation truthful", async () => {
  const list = await read("app/products/ProductListClient.tsx");
  const presentation = await read("lib/products/presentation.ts");
  const productData = await read("lib/data/products.ts");
  const search = await read("lib/data/public-search.ts");

  assert.match(list, /interaction\.countsReady \? interaction\.counts\.support : product\.supportCount/);
  assert.doesNotMatch(list, /product\.supportCount \+ \(interaction\.counts\.support/);
  assert.match(presentation, /return "unknown"/);
  assert.match(presentation, /unknown: "نامشخص"/);
  assert.match(productData, /return normalizeProductLifecycleStage\(value\)/);
  assert.match(search, /productSearchStatusGroup\(lifecycleStage, hasDemo\)/);
});

test("phase 8 requires explicit publication consent and safe product input", async () => {
  const form = await read("components/creator/ProductSubmitForm.tsx");
  const route = await read("app/api/products/route.ts");
  const schema = await read("lib/products/submission-schema.ts");
  const data = await read("lib/data/products.ts");

  assert.match(form, /acceptedTerms: false/);
  assert.match(schema, /acceptedTerms: z\.boolean\(\)/);
  assert.match(route, /validateProductSubmission\(body as Record<string, unknown>/);
  assert.match(route, /requirePublicationFields: !isDraft/);
  assert.match(schema, /superRefine/);
  assert.match(schema, /validateProductSubmission/);
  assert.match(data, /publicationConsent:/);
  assert.match(data, /PRODUCT_PUBLICATION_TERMS_VERSION/);
  assert.match(data, /isTrustedPersistedMediaUrl\(rawImageUrl\)/);
  assert.match(data, /isSafeProductExternalUrl\(rawLink\)/);
});

test("phase 8 removes misleading UI fallbacks and restores semantic controls", async () => {
  const guideSource = await read("app/guide/[slug]/layout.tsx");
  const accountSource = await read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const notificationCenterSource = await read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const notificationSettingsSource = await read("components/notifications/NotificationSettingsV2Panel.tsx");
  const notFoundSource = await read("app/not-found.tsx");
  const revenueSource = await read("app/(dashboard)/me/revenue/RevenueCenterClient.tsx");
  const statusSource = await read("components/status/StatusPageClient.tsx");

  assert.doesNotMatch(guideSource, /RavajHeader|RavajFooter/);
  assert.doesNotMatch(accountSource, /NotificationSettingsV2Panel/);
  assert.match(notificationCenterSource, /<NotificationSettingsV2Panel \/>/);
  assert.match(notificationSettingsSource, /role="switch"/);
  assert.match(notificationSettingsSource, /aria-checked=\{checked\}/);
  assert.match(notFoundSource, /action: "دیدن همراهی‌ها",[\s\S]*?href: "\/hamrahi"/);
  assert.match(revenueSource, /hasOwnProperty\.call\(entitlementLabels, key\)/);
  assert.doesNotMatch(revenueSource, /entitlementLabels\[key\] \|\| key/);
  assert.match(statusSource, /hasIntentionallyDisabledService/);
  assert.match(statusSource, /سرویس‌های فعال بدون اختلال‌اند/);
  assert.doesNotMatch(statusSource, /همه سرویس‌ها در دسترس‌اند/);
});
