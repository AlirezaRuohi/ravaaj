import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const userApi = read("app/api/me/services/route.ts");
const adminApi = read("app/api/admin/rawag-plus/service-orders/route.ts");
const userClient = read("app/(dashboard)/me/services/ServiceOrdersClient.tsx");
const adminClient = read("app/admin/rawag-plus/service-orders/ServiceOrdersAdminClient.tsx");
const controlsApi = read("app/api/admin/rawag-plus/addons/route.ts");
const pricing = read("app/pricing/PlusStoreClient.tsx");

test("every service can be requested but no checkout is initiated", () => {
  assert.match(pricing, /\/me\/services\?service=/);
  assert.match(pricing, /فروش و پرداخت هنوز فعال نیست/);
  assert.match(userClient, /ثبت درخواست بررسی \(بدون پرداخت\)/);
  assert.doesNotMatch(userApi, /payment\.create|paymentPurpose|\/api\/payments/);
  assert.doesNotMatch(userClient, /fetch\(["']\/api\/payments/);
});

test("user request is authenticated and never uses a client supplied price", () => {
  assert.match(userApi, /getSessionUserId/);
  assert.match(userApi, /isSameOriginMutation/);
  assert.match(userApi, /getWorkspaceMembership/);
  assert.match(userApi, /readPlusPublicAddonStates/);
  assert.match(userApi, /requestKey/);
  assert.match(userApi, /P2002/);
  assert.match(userApi, /states\[addon\.id\]\.unitPriceToman/);
  assert.doesNotMatch(userApi, /input\.unitPrice|input\.price/);
});

test("admin updates are version guarded, audited and permission checked", () => {
  assert.match(adminApi, /settings\.manage/);
  assert.match(adminApi, /isSameOriginMutation/);
  assert.match(adminApi, /consumeRateLimit/);
  assert.match(adminApi, /expectedUpdatedAt/);
  assert.match(adminApi, /mayTransitionServiceOrder/);
  assert.match(adminApi, /appendAdminAudit/);
  assert.match(adminClient, /SERVICE_ORDER_TRANSITIONS/);
  assert.match(userClient, /ravaj-connection-scroll/);
});

test("pricing settings are server managed and public Pricing stays noindex", () => {
  assert.match(controlsApi, /unitPriceToman/);
  assert.match(controlsApi, /pricingMode/);
  assert.match(controlsApi, /appendAdminAudit/);
  assert.match(read("app/pricing/page.tsx"), /index: false/);
  assert.match(read("app/(dashboard)/me/services/page.tsx"), /redirect\("\/auth\?next=\/me\/services"\)/);
});
