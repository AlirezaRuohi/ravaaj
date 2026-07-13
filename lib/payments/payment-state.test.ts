import assert from "node:assert/strict";
import test from "node:test";
import { canAdminTransitionPaymentStatus } from "./payment-state";

test("generic admin payment actions cannot manufacture a successful payment", () => {
  assert.equal(canAdminTransitionPaymentStatus({ from: "created", to: "success" }).ok, false);
  assert.equal(canAdminTransitionPaymentStatus({ from: "failed", to: "success" }).ok, false);
  assert.equal(canAdminTransitionPaymentStatus({ from: "refunded", to: "success" }).ok, false);
});

test("generic admin payment actions only fail unfinished payments or refund success", () => {
  assert.deepEqual(canAdminTransitionPaymentStatus({ from: "pending_gateway", to: "failed" }), { ok: true, idempotent: false });
  assert.deepEqual(canAdminTransitionPaymentStatus({ from: "success", to: "refunded" }), { ok: true, idempotent: false });
  assert.deepEqual(canAdminTransitionPaymentStatus({ from: "failed", to: "failed" }), { ok: true, idempotent: true });
});
