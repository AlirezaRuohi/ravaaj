import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

function file(path: string) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

test("payment history never trusts a success state without real gateway provenance", () => {
  const route = file("../../app/api/me/revenue/plus-v2/subscriptions/route.ts");
  assert.match(route, /ownerUserId: userId/);
  assert.match(route, /providerVerified: !sourcePayment.mock/);
  assert.match(route, /sourcePayment\.method === "gateway"/);
  assert.match(route, /sourcePayment\.purpose === "subscription_payment"/);
  assert.match(route, /sourcePayment\.gatewayRef/);
  assert.match(route, /gateway\?\.active === true/);
  assert.match(route, /gateway\.mode === "live"/);
  assert.match(route, /gateway\.provider !== "demo"/);
  const presentation = file("./plus-v2-subscription-presentation.ts");
  assert.match(presentation, /payment\?\.providerVerified === true/);
  assert.match(presentation, /payment\.refundedAt/);
});

test("period cancellation never approves an expired or future subscription", () => {
  const billing = file("./plus-v2-billing.ts");
  assert.match(billing, /SUBSCRIPTION_PERIOD_INACTIVE/);
  assert.match(billing, /sub\.currentPeriodStart > new Date\(\)/);
  assert.match(billing, /sub\.currentPeriodEnd <= new Date\(\)/);
  assert.match(billing, /cancelAtPeriodEnd: true/);
});

test("renewal/switch quote is strictly read-only, scoped and never charges", () => {
  const client = file("../../app/(dashboard)/me/revenue/plus-v2/subscriptions/PlusV2TermQuote.tsx");
  const route = file("../../app/api/me/revenue/plus-v2/quote/route.ts");
  const container = file("../../app/(dashboard)/me/revenue/plus-v2/subscriptions/SubscriptionManagerClient.tsx");
  assert.match(client, /\/api\/me\/revenue\/plus-v2\/quote/);
  assert.match(client, /credentials: "same-origin"/);
  assert.match(client, /aria-pressed/);
  assert.match(container, /<PlusV2TermQuote/);
  assert.doesNotMatch(client, /\/api\/payments/);
  assert.match(route, /prisma\.plusV2Price\.findUnique/);
  assert.match(route, /assertRevenueFinanceRole/);
  assert.match(route, /PLUS_V2_CHECKOUT_DISABLED/);
  assert.match(route, /checkoutAvailable: false/);
});

test("manual bank confirmation is recognized only with reviewed bank reference, never receipt alone", () => {
  const route = file("../../app/api/me/revenue/plus-v2/subscriptions/route.ts");
  assert.match(route, /sourcePayment.method === "manual_card_to_card"/);
  assert.match(route, /reviewStatus === "approved"/);
  assert.match(route, /reviewedByAdminId/);
  assert.match(route, /gatewayRef === `MANUAL-/);
  assert.match(route, /!sourcePayment.refundedAt/);
});
