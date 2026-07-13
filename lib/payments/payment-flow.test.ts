import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PaymentStatus } from "@prisma/client";
import { isEffectivePayment } from "./policy";
import { gatewayProviderImplemented } from "./gateways";

test("successful demo payments intentionally participate in acceptance-test data", () => {
  assert.equal(isEffectivePayment({ status: PaymentStatus.success }), true);
  assert.equal(isEffectivePayment({ status: PaymentStatus.failed }), false);
});

test("only implemented gateway adapters can be activated", () => {
  assert.equal(gatewayProviderImplemented("demo"), true);
  assert.equal(gatewayProviderImplemented("zarinpal"), false);
  assert.equal(gatewayProviderImplemented("custom"), false);
});

test("payment route enforces gateway authorization and updates the full demo workflow", () => {
  const route = readFileSync(new URL("../../app/api/payments/route.ts", import.meta.url), "utf8");
  assert.match(route, /getAuthorizedPaymentGateway/);
  assert.match(route, /gatewayId:\s*gateway\.id/);
  assert.match(route, /mock:\s*true/);
  assert.match(route, /campaignOrder\.create/);
  assert.match(route, /campaignSettlement\.upsert/);
  assert.match(route, /willing_to_pay/);
  assert.match(route, /پرداخت باید از یک محصول، نیاز یا همراهی معتبر آغاز شود/);
  assert.match(route, /entityType: "product", slug: entitySlug, type: "support"/);
});

test("database schema prevents duplicate product reactions and models gateway allowlists", () => {
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(schema, /@@unique\(\[productId, userId\]\)/);
  assert.match(schema, /model PaymentGateway\s*{/);
  assert.match(schema, /model PaymentGatewayAccess\s*{/);
  assert.match(schema, /gatewayId\s+String\?/);
});
