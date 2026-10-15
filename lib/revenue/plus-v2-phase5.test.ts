import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { ADDON_RULES, addonCatalogIntegrity, addonRule, additionalAddonNeeded,
  includedAddonAllowance, isAddonCode, addonSalesEnabled, type AddonAllowanceDecision } from "./plus-v2-addon-policy";
import { validAddonPrice, readAddonVerifiedQuote, addonsUserFacingAvailable } from "./plus-v2-addon-orders";

const file = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("every one of the 18 storefront items has an exact service, scope, and mode", () => {
  assert.equal(ADDON_RULES.length, 18);
  assert.equal(addonCatalogIntegrity(), true);
  for (const rule of ADDON_RULES) {
    assert.equal(isAddonCode(rule.code), true);
    assert.equal(addonRule(rule.code).scope, rule.scope);
    assert.ok(["account", "workspace"].includes(rule.scope));
    assert.ok(["time", "unit", "capacity"].includes(rule.mode));
  }
  assert.equal(isAddonCode("unknown-service"), false);
});

test("standalone add-ons don't re-bill included active entitlements", () => {
  for (const code of ["ad-free", "prelaunch-chat", "partner-offers", "personal-alerts", "priority-support"] as const) {
    assert.deepEqual(additionalAddonNeeded({ code, accountPlan: "peak", workspacePlan: "peak", includedUsed: 0, requestedUnits: 1 }),
      { needed: false, reason: "already_included" });
  }
  assert.equal(includedAddonAllowance("content-boost", "free", "growth"), 1);
  assert.equal(includedAddonAllowance("content-boost", "free", "peak"), 3);
  assert.equal(additionalAddonNeeded({ code: "content-boost", accountPlan: "free",
    workspacePlan: "growth", includedUsed: 0, requestedUnits: 1 }).needed, false);
  assert.equal(additionalAddonNeeded({ code: "content-boost", accountPlan: "free",
    workspacePlan: "growth", includedUsed: 1, requestedUnits: 1 }).needed, true);
  assert.equal(additionalAddonNeeded({ code: "content-boost", accountPlan: "free",
    workspacePlan: "growth", includedUsed: 1, requestedUnits: 2 }).needed, true);
  assert.deepEqual(additionalAddonNeeded({ code: "content-boost", accountPlan: "free",
    workspacePlan: "growth", includedUsed: 0, requestedUnits: 2 }),
    { needed: true, unitsToBuy: 1, includedRemaining: 1 });
});

test("scope and capacity follow actual ownership and workspace plans", () => {
  assert.equal(addonRule("ad-free").scope, "account");
  assert.equal(addonRule("advanced-analytics-report").scope, "workspace");
  assert.equal(includedAddonAllowance("extra-member", "discover", "free"), 1);
  assert.equal(includedAddonAllowance("extra-member", "discover", "peak"), 5);
  assert.equal(includedAddonAllowance("extra-media-space", "discover", "growth"), 1024);
  assert.equal(includedAddonAllowance("launch-growth-review-session", "free", "growth"), 1);
  assert.equal(includedAddonAllowance("launch-growth-review-session", "free", "peak"), 1);
  assert.equal(includedAddonAllowance("launch-growth-review-session", "free", "peak"), 45);
  for (const units of [0, -1, 2.5, 999999]) {
    assert.equal(additionalAddonNeeded({ code: "extra-member", accountPlan: "free",
      workspacePlan: "free", includedUsed: 1, requestedUnits: units }).reason, "invalid_units");
  }
});

test("only approved, current, positive-value DB prices can be quoted", () => {
  const price = { amount: 18000, currency: "IRT", active: true, approvedAt: new Date("2026-10-12T12:00:00Z"), priceVersion: 1 };
  assert.equal(validAddonPrice(price), true);
  assert.equal(validAddonPrice({ ...price, active: false }), false);
  assert.equal(validAddonPrice({ ...price, approvedAt: null }), false);
  assert.equal(validAddonPrice({ ...price, amount: 0 }), false);
  assert.equal(validAddonPrice({ ...price, currency: "USD" }), false);
  assert.equal(validAddonPrice({ ...price, priceVersion: 0 }), false);
});

test("payment quotes are strictly typed, scoped, and cannot be invented from a browser amount", () => {
  const q = { code: "ad-free", ownerUserId: "buyer", billingWorkspaceId: "workspace",
    workspaceId: null, termMonths: 1, units: 1, amount: 18000, currency: "IRT",
    priceVersion: 1, idempotencyKey: "addon_123456789012" };
  assert.deepEqual(readAddonVerifiedQuote({ plusV2AddonQuote: q }), q);
  assert.equal(readAddonVerifiedQuote({ plusV2AddonQuote: { ...q, code: "unknown" } }), null);
  assert.equal(readAddonVerifiedQuote({ plusV2AddonQuote: { ...q, workspaceId: "workspace" } }), null);
  assert.equal(readAddonVerifiedQuote({ plusV2AddonQuote: { ...q, amount: -1 } }), null);
  assert.equal(readAddonVerifiedQuote({ plusV2AddonQuote: { ...q, termMonths: 2 } }), null);
});

test("add-on sales and checkout remain inaccessible before provider and operational gates", () => {
  const previous = process.env.RAWAG_PLUS_V2_ADDONS_ENABLED;
  try { delete process.env.RAWAG_PLUS_V2_ADDONS_ENABLED; assert.equal(addonSalesEnabled(), false); }
  finally { if (previous === undefined) delete process.env.RAWAG_PLUS_V2_ADDONS_ENABLED;
    else process.env.RAWAG_PLUS_V2_ADDONS_ENABLED = previous; }
  assert.equal(addonsUserFacingAvailable(), false);
  const route = file("../../app/api/me/revenue/plus-v2/addons/route.ts");
  const orders = file("./plus-v2-addon-orders.ts");
  const schema = file("../../prisma/schema.prisma");
  const migration = file("../../prisma/migrations/20261012143000_plus_v2_phase5_addon_orders/migration.sql");
  assert.ok(route.includes('code: "PAYMENT_PROVIDER_NOT_READY"'));
  assert.ok(orders.includes("PaymentPurpose.addon_purchase"));
  assert.ok(orders.includes('payment.gateway.mode !== "live"'));
  assert.ok(orders.includes("pg_advisory_xact_lock"));
  assert.ok(orders.includes("TransactionIsolationLevel.Serializable"));
  assert.ok(orders.includes("INCLUDED_QUOTA_REMAINING"));
  assert.ok(orders.includes("provider_verified_refund"));
  assert.ok(schema.includes("model PlusV2AddonOrder"));
  assert.ok(migration.includes("ENABLE ROW LEVEL SECURITY"));
  assert.ok(migration.includes("REVOKE ALL ON TABLE"));
});

test("staged shop always renders approved offers and owner-scoped history when sales are disabled", () => {
  const logic = file("./plus-v2-addon-orders.ts");
  const ui = file("../../app/(dashboard)/me/revenue/plus-v2/addons/PlusV2AddonStoreClient.tsx");
  const page = file("../../app/(dashboard)/me/services/page.tsx");
  const request = file("../../app/(dashboard)/me/services/ServiceOrdersClient.tsx");
  assert.ok(logic.includes("catalogAvailable: true"));
  assert.ok(logic.includes("enabled: addonSalesEnabled()"));
  assert.ok(!logic.includes('if (!addonSalesEnabled()) return { enabled: false'));
  assert.ok(logic.includes('where: { ownerUserId: userId }'));
  assert.ok(logic.includes("usages: { orderBy:"));
  assert.ok(ui.includes("offerSelections") && ui.includes("ravaj-connection-scroll"));
  assert.ok(ui.includes("سوابق مصرف اعتبار"));
  assert.ok(ui.includes("ثبت درخواست بررسی"));
  assert.ok(ui.includes("encodeURIComponent(workspaceId)"));
  assert.ok(page.includes("initialWorkspaceId"));
  assert.ok(request.includes("initialWorkspaceId"));
});

test("quote prices only additional units, not units already included in the plan", () => {
  const logic = file("./plus-v2-addon-orders.ts");
  assert.match(logic, /const billableUnits = allowance\.unitsToBuy/);
  assert.match(logic, /code, termMonths, units: billableUnits/);
  assert.match(logic, /billableUnits: 0, amount: 0/);
  assert.match(logic, /reason: addonSalesEnabled\(\) \? "PAYMENT_PROVIDER_NOT_CONNECTED"/);
  assert.deepEqual(additionalAddonNeeded({ code: "content-boost",
    accountPlan: "free", workspacePlan: "growth", includedUsed: 0, requestedUnits: 2 }),
    { needed: true, unitsToBuy: 1, includedRemaining: 1 });
});

test("purchased units need an authenticated live verified payment and storage/seats count real usage", () => {
  const logic = file("./plus-v2-addon-orders.ts");
  assert.ok(logic.includes("payment: { is: { status: PaymentStatus.success, verifiedAt: { not: null }"));
  assert.ok(logic.includes('gateway: { is: { mode: "live", active: true } }'));
  assert.ok(logic.includes("status: \"pending\", expiresAt: { gt: now }"));
  assert.ok(logic.includes("Math.ceil(((usage._sum.size ?? 0) + (usage._sum.variantBytes ?? 0))"));
  assert.ok(logic.includes('throw new PlusV2AddonError("INVALID_USAGE_REASON"'));
  assert.equal(includedAddonAllowance("launch-growth-review-session", "free", "growth"), 1);
  assert.equal(includedAddonAllowance("launch-growth-review-session", "free", "peak"), 1);
});

test("add-on allowance decisions are discriminated and billable units are always concrete", () => {
  const additional: AddonAllowanceDecision = additionalAddonNeeded({
    code: "content-boost", accountPlan: "free", workspacePlan: "growth",
    includedUsed: 0, requestedUnits: 2,
  });
  assert.equal(additional.needed, true);
  if (additional.needed) {
    const billableUnits: number = additional.unitsToBuy;
    assert.equal(billableUnits, 1);
    assert.ok(Number.isSafeInteger(billableUnits) && billableUnits > 0);
  }
  const covered = additionalAddonNeeded({
    code: "content-boost", accountPlan: "free", workspacePlan: "growth",
    includedUsed: 0, requestedUnits: 1,
  });
  assert.deepEqual(covered, { needed: false, reason: "included_remaining" });
});
