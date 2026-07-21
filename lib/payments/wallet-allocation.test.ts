import assert from "node:assert/strict";
import test from "node:test";
import { planWalletPayment } from "@/lib/wallet/allocation";

test("wallet payment consumes bonus before cash", () => {
  assert.deepEqual(
    planWalletPayment(180_000, { bonusBalance: 80_000, cashBalance: 200_000 }, true),
    { bonusAmount: 80_000, cashAmount: 100_000, walletAmount: 180_000, gatewayAmount: 0 },
  );
});

test("mixed payment leaves at least the gateway minimum", () => {
  assert.deepEqual(
    planWalletPayment(100_000, { bonusBalance: 95_000, cashBalance: 0 }, true),
    { bonusAmount: 90_000, cashAmount: 0, walletAmount: 90_000, gatewayAmount: 10_000 },
  );
});

test("reserved balances cannot be spent", () => {
  assert.deepEqual(
    planWalletPayment(90_000, { bonusBalance: 50_000, cashBalance: 100_000, reservedBonus: 20_000, reservedCash: 70_000 }, true),
    { bonusAmount: 30_000, cashAmount: 30_000, walletAmount: 60_000, gatewayAmount: 30_000 },
  );
});

test("wallet can be explicitly disabled", () => {
  assert.deepEqual(
    planWalletPayment(75_000, { bonusBalance: 100_000, cashBalance: 100_000 }, false),
    { bonusAmount: 0, cashAmount: 0, walletAmount: 0, gatewayAmount: 75_000 },
  );
});
