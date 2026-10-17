import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isAddonCode } from "./plus-v2-addon-policy";
import { PRICE_MAX_IRT, PricingAdminError, PRICING_PERMISSION, validatePricingChange } from "./plus-v2-admin-pricing";

const source = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const plan = { type: "plan", planKey: "discover", termMonths: 1, amount: 120000,
  active: true, expectedVersion: 0, reason: "قیمت جدید تأیید شد" };
const addon = { type: "addon", code: "ad-free", units: 1, termMonths: 12, amount: 250000,
  active: false, expectedVersion: 4, reason: "تغییر تعرفه سالانه" };
const rejects = (input: unknown) => assert.throws(() => validatePricingChange(input),
  (e: unknown) => e instanceof PricingAdminError && e.httpStatus === 400);

test("admin can price discover/growth/peak for 1 3 6 and 12 months only", () => {
  for (const planKey of ["discover", "growth", "peak"]) {
    for (const termMonths of [1, 3, 6, 12]) {
      const parsed = validatePricingChange({ ...plan, planKey, termMonths });
      assert.equal(parsed.type, "plan");
      assert.equal(parsed.amount, 120000);
    }
  }
  for (const planKey of ["free", "pro", "admin", null, ""]) rejects({ ...plan, planKey });
  for (const termMonths of [0, 2, 13, "12", -1, null]) rejects({ ...plan, termMonths });
});

test("all and only the 18 add-ons can be assigned prices with a bounded unit count", () => {
  const catalog = source("./plus-v2-addons.ts");
  assert.ok(catalog.includes("PLUS_ADDONS"));
  const keys = ["ad-free", "prelaunch-chat", "partner-offers", "product-selection-guide", "personal-alerts",
    "priority-support", "content-boost", "feedback-forms-reactions", "advanced-conversation-management",
    "advanced-analytics-report", "special-badges-themes", "linkedin-introduction", "article-with-link",
    "followers-campaign", "message-credit", "extra-member", "extra-media-space", "launch-growth-review-session"];
  assert.equal(keys.length, 18);
  for (const code of keys) {
    assert.equal(isAddonCode(code), true);
    assert.equal(validatePricingChange({ ...addon, code }).type, "addon");
  }
  rejects({ ...addon, code: "outside-catalog" });
  rejects({ ...addon, units: 0 });
  rejects({ ...addon, units: 2049 });
});

test("price updates are bounded, reasoned and version-locked", () => {
  assert.deepEqual(validatePricingChange(plan), plan);
  assert.deepEqual(validatePricingChange(addon), addon);
  for (const amount of [0, -5, 1.3, NaN, Infinity, "30000", PRICE_MAX_IRT + 1])
    rejects({ ...plan, amount });
  for (const expectedVersion of [-1, 2.5, "1", 2_147_483_647])
    rejects({ ...plan, expectedVersion });
  for (const reason of ["", "short", "a".repeat(501), null])
    rejects({ ...plan, reason });
  rejects({ ...plan, active: "true" });
  rejects({ ...plan, type: "wallet" });
});

test("dedicated pricing right is superadmin-only by default but can be explicitly delegated", () => {
  const none = { role: "ادمین مالی", permissions: [] };
  const owner = { role: "super_admin", permissions: [] };
  const delegated = { role: "ادمین مالی", permissions: [PRICING_PERMISSION] };
  assert.equal(hasPermission(none, PRICING_PERMISSION), false);
  assert.equal(hasPermission(owner, PRICING_PERMISSION), true);
  assert.equal(hasPermission(delegated, PRICING_PERMISSION), true);
  const route = source("../../app/api/admin/plus-v2/pricing/route.ts");
  assert.ok(route.includes("hasPermission(session, PRICING_PERMISSION)"));
  assert.ok(route.includes("getAdminSession"));
  assert.ok(route.includes("isSameOriginMutation"));
  assert.ok(route.includes("consumeRateLimit"));
  assert.ok(route.includes("no-store"));
});

test("concurrent admins cannot overwrite stale versions and every price mutation is audited", () => {
  const service = source("./plus-v2-admin-pricing.ts");
  assert.ok(service.includes("pg_advisory_xact_lock"));
  assert.ok(service.includes("STALE_PRICE_VERSION"));
  assert.ok(service.includes("expectedVersion"));
  assert.ok(service.includes("appendAdminAudit"));
  assert.ok(service.includes('actionType: "plus_v2_price_change"'));
  assert.ok(service.includes("reason: input.reason"));
  assert.ok(service.includes("TransactionIsolationLevel.ReadCommitted"));
});

test("legacy add-on editor is closed, unified editor covers plan and add-on prices", () => {
  const oldApi = source("../../app/api/admin/plus-v2/addons/route.ts");
  const redirects = source("../../next.config.ts");
  const page = source("../../app/admin/plus-v2/pricing/page.tsx");
  const ui = source("../../app/admin/plus-v2/pricing/PricingAdminClient.tsx");
  assert.ok(oldApi.includes('code: "MOVED_TO_PRICING"'));
  assert.ok(redirects.includes('source: "/admin/plus-v2/addons", destination: "/admin/plus-v2/pricing"'));
  assert.ok(page.includes("PRICING_PERMISSION"));
  assert.ok(ui.includes("تاریخچه ۵۰ تغییر آخر"));
  assert.ok(ui.includes("قیمت پلن‌ها و خدمات افزوده"));
  assert.ok(ui.includes("در حال ثبت"));
});

test("pricing admin cannot enable checkout or rewrite previous paid receipts", () => {
  const route = source("../../app/api/admin/plus-v2/pricing/route.ts");
  const service = source("./plus-v2-admin-pricing.ts");
  const planQuote = source("../../app/api/me/revenue/plus-v2/quote/route.ts");
  const addonQuote = source("../../lib/revenue/plus-v2-addon-orders.ts");
  assert.ok(route.includes("checkoutAvailable: false"));
  assert.ok(planQuote.includes('saleReady: false'));
  assert.ok(addonQuote.includes("validAddonPrice(price)"));
  assert.ok(service.includes("plusV2Price.upsert"));
  assert.ok(service.includes("plusV2AddonPrice.upsert"));
  assert.ok(!service.includes("plusV2Subscription.update"));
  assert.ok(!service.includes("plusV2AddonOrder.update"));
  assert.ok(!service.includes("payment.update"));
});
