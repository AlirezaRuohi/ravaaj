import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../../app/api/admin/rawag-plus/addons/route.ts", import.meta.url), "utf8");
const admin = readFileSync(new URL("../../app/admin/rawag-plus/addons/PlusAddonAdminClient.tsx", import.meta.url), "utf8");
const pricing = readFileSync(new URL("../../app/pricing/PlusStoreClient.tsx", import.meta.url), "utf8");

test("phase 8 service changes require RBAC, CSRF and an audit reason", () => {
  assert.match(api, /settings\.manage/);
  assert.match(api, /isSameOriginMutation/);
  assert.match(api, /appendAdminAudit/);
  assert.match(api, /REASON_REQUIRED/);
  assert.match(api, /expectedUpdatedAt/);
  assert.match(api, /CHECKOUT_NOT_READY/);
});

test("phase 8 admin distinctly displays, activates and marks delivery readiness without releasing checkout", () => {
  assert.match(admin, /deliveryReady/);
  assert.match(admin, /orderable/);
  assert.match(admin, /قابل سفارش \(قفل\)/);
  assert.match(admin, /دلیل تغییر/);
  assert.match(pricing, /جزئیات خدمت/);
  assert.match(pricing, /فروش این خدمت هنوز فعال نیست/);
});
