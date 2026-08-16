import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const schema = read("../../prisma/schema.prisma");
const migration = read("../../prisma/migrations/20260720120000_wallet_ledger_and_payment_allocations/migration.sql");
const hardeningMigration = read("../../prisma/migrations/20260721120000_harden_wallet_atomicity/migration.sql");
const walletService = read("../wallet/ledger-service.ts");
const walletAllocation = read("../wallet/allocation.ts");
const paymentRoute = read("../../app/api/payments/route.ts");
const gatewayClient = read("../../app/(checkout)/payment/gateway/GatewayClient.tsx");
const paymentLifecycle = read("../payments/payment-lifecycle.ts");
const topupAttempt = read("../payments/topup-attempt.ts");
const walletApi = read("../../app/api/me/wallet/route.ts");
const walletTopupApi = read("../../app/api/me/wallet/topup/route.ts");
const walletPanel = read("../../app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
const walletTransactionsPanel = read("../../app/(dashboard)/me/_components/WalletTransactionsReceiptPanel.tsx");
const dashboard = read("../../app/(dashboard)/me/MeDashboardClient.tsx");
const accountPanel = read("../../app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const reconciliation = read("../payments/reconciliation.ts");
const referrals = read("../auth/referrals.ts");
const adminOperations = read("../admin/operations.ts");
const adminActions = read("../../app/admin/_lib/admin-operations.ts");
const dailyMaintenance = read("../maintenance/daily-maintenance.ts");


test("wallet schema separates cash, bonus, reservations and payment allocations", () => {
  assert.match(schema, /model WalletAccount[\s\S]*cashBalance[\s\S]*bonusBalance[\s\S]*reservedCash[\s\S]*reservedBonus/);
  assert.match(schema, /model WalletTransaction[\s\S]*idempotencyKey[\s\S]*cashBalanceAfter[\s\S]*bonusBalanceAfter/);
  assert.match(schema, /model WalletReservation[\s\S]*status[\s\S]*expiresAt/);
  assert.match(schema, /model PaymentAllocation[\s\S]*source[\s\S]*amount/);
  assert.match(schema, /enum PaymentPurpose[\s\S]*wallet_topup/);
  assert.match(schema, /enum PaymentAllocationSource[\s\S]*wallet_cash[\s\S]*wallet_bonus[\s\S]*gateway/);
});


test("wallet migration preserves legacy credit and backfills external allocations", () => {
  assert.match(migration, /INSERT INTO "wallet_accounts"/);
  assert.match(migration, /legacy_credit_migration/);
  assert.match(migration, /GREATEST\(u\."credit", 0\)/);
  assert.match(migration, /Existing payments predate allocation rows/);
  assert.match(migration, /CHECK \("cashBalance" >= 0/);
  assert.doesNotMatch(migration, /DROP COLUMN\s+"credit"/i);
});


test("wallet service is ledgered, locked, idempotent and has reservation lifecycle", () => {
  assert.match(walletService, /pg_advisory_xact_lock/);
  assert.match(walletService, /walletTransaction\.create/);
  assert.match(walletService, /idempotencyKey/);
  assert.match(walletService, /reserveWalletForPayment/);
  assert.match(walletService, /commitWalletReservation/);
  assert.match(walletService, /releaseWalletReservation/);
  assert.match(walletService, /releaseExpiredWalletReservations/);
  assert.match(walletService, /payment\.userId !== input\.userId \|\| payment\.amount !== Math\.trunc\(input\.totalAmount\)/);
  assert.match(dailyMaintenance, /maintenance\.wallet-reservations/);
  assert.match(walletService, /refundWalletPaymentAllocations/);
  assert.match(walletService, /reverseWalletTopup/);
  assert.doesNotMatch(walletService, /syncLegacyBonusMirror/);
  assert.match(walletService, /WalletLedgerService/);
  assert.match(hardeningMigration, /users_credit_read_only/);
  assert.match(hardeningMigration, /users_credit_insert_zero/);
  assert.match(hardeningMigration, /legacyPaymentMethod/);
  assert.match(hardeningMigration, /SET "source" = 'wallet_bonus'/);
  assert.match(hardeningMigration, /wallet_transactions_append_only/);
  assert.match(hardeningMigration, /payment_allocations_append_only/);
  assert.match(hardeningMigration, /wallet_accounts_balance_invariants_check/);
  assert.match(walletAllocation, /const bonusAmount = Math\.min\(available\.bonus, walletAmount\)/);
  assert.match(walletAllocation, /gatewayAmount > 0 && gatewayAmount < minimumGatewayAmount/);
});


test("checkout supports wallet-only, mixed and wallet top-up payments without trusting client allocations", () => {
  assert.match(paymentRoute, /PaymentPurpose\.wallet_topup/);
  assert.match(paymentRoute, /reserveWalletForPayment\(tx/);
  assert.match(paymentRoute, /finalizePaymentAttempt\(tx/);
  assert.doesNotMatch(paymentRoute, /debitWalletForPayment/);
  assert.match(paymentLifecycle, /PaymentMethod\.mixed/);
  assert.match(paymentLifecycle, /PaymentMethod\.wallet/);
  assert.match(paymentLifecycle, /walletReservation/);
  assert.match(paymentLifecycle, /پرداخت کیف پول بدون رزرو معتبر قابل نهایی‌سازی نیست/);
  assert.match(paymentRoute, /planWalletPayment\(amount, walletSnapshot/);
  assert.doesNotMatch(paymentRoute, /body\.walletCashAmount|body\.walletBonusAmount|body\.gatewayAmount/);
  assert.match(gatewayClient, /استفاده از موجودی کیف پول/);
  assert.match(gatewayClient, /پرداخت از کیف پول/);
  assert.match(gatewayClient, /walletPlan\.gatewayAmount/);
  assert.match(gatewayClient, /purpose:\s*isWalletTopup \|\| isRevenuePurchase \? purpose : undefined/);
});


test("wallet top-up and dashboard are independent from account settings", () => {
  assert.match(walletTopupApi, /purpose=wallet_topup/);
  assert.match(walletTopupApi, /createWalletTopupAttemptToken/);
  assert.match(topupAttempt, /createHmac/);
  assert.match(topupAttempt, /payload\.userId !== expected\.userId/);
  assert.match(topupAttempt, /payload\.amount !== Math\.trunc\(expected\.amount\)/);
  assert.match(walletApi, /walletTransaction\.findMany/);
  assert.match(walletPanel, /شارژ کیف پول/);
  assert.match(walletPanel, /dashboard-card/);
  assert.doesNotMatch(walletPanel, /تراکنش‌های کیف پول|گردش کیف پول/);
  assert.match(walletTransactionsPanel, /گردش کیف پول/);
  assert.match(walletTransactionsPanel, /\/api\/me\/wallet\?take=100/);
  assert.match(dashboard, /WalletTransactionsReceiptPanel/);
  assert.match(dashboard, /id:\s*"wallet"/);
  assert.match(dashboard, /case "wallet"/);
  assert.doesNotMatch(accountPanel, /اعتبار قابل استفاده/);
});


test("refunds, referrals and admin adjustments return through the wallet ledger", () => {
  assert.match(reconciliation, /refundWalletPaymentAllocations/);
  assert.match(reconciliation, /reverseWalletTopup/);
  assert.match(reconciliation, /buildPaymentRefundPlan/);
  assert.match(reconciliation, /const automaticallyRefundable = payments\.filter/);
  assert.match(reconciliation, /await refundWalletPaymentAllocations\(tx, \{[\s\S]*paymentId: payment\.id/);
  assert.match(referrals, /creditWallet\(tx/);
  assert.match(referrals, /WalletBucket\.bonus/);
  assert.match(adminOperations, /adjustWalletBonus\(tx/);
  assert.match(adminActions, /تنظیم اعتبار هدیه کیف پول/);
  assert.doesNotMatch(adminActions, /value:\s*"credit",\s*label:\s*"از اعتبار کاربر"/);
});
