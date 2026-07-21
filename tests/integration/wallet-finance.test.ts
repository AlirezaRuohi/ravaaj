import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userIds = Array.from({ length: 10 }, (_, index) => `wallet-finance-user-${index}-${suffix}`);
const needSlug = `wallet-finance-need-${suffix}`;

let prisma: typeof import("@/lib/db/prisma").prisma;
let needId = "";

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  for (const [index, id] of userIds.entries()) {
    await prisma.user.create({ data: { id, name: `Wallet Test ${index}`, status: "active" } });
  }
  const need = await prisma.need.create({
    data: { slug: needSlug, title: "Wallet finance test", description: "integration", status: "published" },
  });
  needId = need.id;
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL app.wallet_ledger_maintenance = 'on'");
    const payments = await tx.payment.findMany({ where: { userId: { in: userIds } }, select: { id: true } });
    const paymentIds = payments.map((row) => row.id);
    await tx.paymentGatewayEvent.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await tx.walletReservation.deleteMany({ where: { userId: { in: userIds } } });
    await tx.paymentAllocation.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await tx.walletTransaction.deleteMany({ where: { userId: { in: userIds } } });
    await tx.payment.deleteMany({ where: { id: { in: paymentIds } } });
    await tx.walletAccount.deleteMany({ where: { userId: { in: userIds } } });
    await tx.need.deleteMany({ where: { id: needId } });
    await tx.user.deleteMany({ where: { id: { in: userIds } } });
  });
  await prisma.$disconnect();
});

async function addBalance(userId: string, cash: number, bonus: number) {
  const { WalletBucket } = await import("@prisma/client");
  const { creditWallet } = await import("@/lib/wallet/service");
  await prisma.$transaction(async (tx) => {
    if (cash > 0) await creditWallet(tx, { userId, bucket: WalletBucket.cash, amount: cash, type: "test_funding", idempotencyKey: `test-cash:${userId}` });
    if (bonus > 0) await creditWallet(tx, { userId, bucket: WalletBucket.bonus, amount: bonus, type: "test_funding", idempotencyKey: `test-bonus:${userId}` });
  });
}

async function createAttempt(input: {
  userId: string;
  amount: number;
  useWallet: boolean;
  gatewayAvailable: boolean;
  outcome: "success" | "failed";
  purpose?: "need_support" | "wallet_topup";
}) {
  const { PaymentMethod, PaymentPurpose, PaymentStatus } = await import("@prisma/client");
  const { finalizePaymentAttempt } = await import("@/lib/payments/payment-lifecycle");
  const { reserveWalletForPayment } = await import("@/lib/wallet/service");
  return prisma.$transaction(async (tx) => {
    const purpose = input.purpose === "wallet_topup" ? PaymentPurpose.wallet_topup : PaymentPurpose.need_support;
    const payment = await tx.payment.create({
      data: {
        orderCode: `WF-${crypto.randomUUID()}`,
        title: "wallet integration",
        amount: input.amount,
        status: input.gatewayAvailable ? PaymentStatus.pending_gateway : PaymentStatus.created,
        method: input.gatewayAvailable ? PaymentMethod.mock_gateway : PaymentMethod.wallet,
        purpose,
        mock: input.gatewayAvailable,
        userId: input.userId,
        needId: purpose === PaymentPurpose.wallet_topup ? null : needId,
      },
    });
    let allocation = { bonusAmount: 0, cashAmount: 0, walletAmount: 0, gatewayAmount: input.amount };
    if (input.useWallet) {
      const reservation = await reserveWalletForPayment(tx, {
        userId: input.userId,
        paymentId: payment.id,
        totalAmount: input.amount,
        gatewayAvailable: input.gatewayAvailable,
        expiresAt: new Date(Date.now() + 60_000),
      });
      allocation = {
        bonusAmount: reservation?.bonusAmount ?? 0,
        cashAmount: reservation?.cashAmount ?? 0,
        walletAmount: (reservation?.bonusAmount ?? 0) + (reservation?.cashAmount ?? 0),
        gatewayAmount: input.amount - (reservation?.bonusAmount ?? 0) - (reservation?.cashAmount ?? 0),
      };
    }
    await finalizePaymentAttempt(tx, { paymentId: payment.id, outcome: input.outcome });
    return { paymentId: payment.id, allocation };
  });
}

test("wallet financial scenarios are atomic and idempotent", { skip: !enabled }, async () => {
  const { PaymentMethod, PaymentPurpose, PaymentStatus } = await import("@prisma/client");
  const { getWalletSnapshot, mergeWalletAccounts, adjustWalletBonus, reserveWalletForPayment } = await import("@/lib/wallet/service");
  const { claimGatewayCallback, callbackPayloadHash, markGatewayCallbackProcessed } = await import("@/lib/payments/gateway-callback");
  const { finalizePaymentAttempt } = await import("@/lib/payments/payment-lifecycle");
  const { refundPaymentAndReconcile } = await import("@/lib/payments/reconciliation");

  // Successful top-up + duplicate callback: cash is credited exactly once.
  const topupPayment = await prisma.payment.create({
    data: { orderCode: `TOP-${suffix}`, title: "topup", amount: 120_000, status: PaymentStatus.pending_gateway, method: PaymentMethod.mock_gateway, purpose: PaymentPurpose.wallet_topup, mock: true, userId: userIds[0] },
  });
  await prisma.$transaction(async (tx) => {
    const payloadHash = callbackPayloadHash({ authority: "same-authority", status: "OK" });
    const first = await claimGatewayCallback(tx, { paymentId: topupPayment.id, provider: "demo", eventKey: "same-authority", outcome: "success", payloadHash });
    assert.equal(first.duplicate, false);
    await finalizePaymentAttempt(tx, { paymentId: topupPayment.id, outcome: "success" });
    await markGatewayCallbackProcessed(tx, first.event.id);
    const duplicate = await claimGatewayCallback(tx, { paymentId: topupPayment.id, provider: "demo", eventKey: "same-authority", outcome: "success", payloadHash });
    assert.equal(duplicate.duplicate, true);
    const secondFinalize = await finalizePaymentAttempt(tx, { paymentId: topupPayment.id, outcome: "success" });
    assert.equal(secondFinalize.duplicate, true);
  });
  assert.equal((await getWalletSnapshot(userIds[0])).cashBalance, 120_000);

  // Full wallet payment.
  await addBalance(userIds[1], 100_000, 50_000);
  const walletOnly = await createAttempt({ userId: userIds[1], amount: 120_000, useWallet: true, gatewayAvailable: false, outcome: "success" });
  assert.deepEqual(walletOnly.allocation, { bonusAmount: 50_000, cashAmount: 70_000, walletAmount: 120_000, gatewayAmount: 0 });
  assert.deepEqual(await getWalletSnapshot(userIds[1]).then((w) => ({ cash: w.cashBalance, bonus: w.bonusBalance, reserved: w.reservedTotal })), { cash: 30_000, bonus: 0, reserved: 0 });

  // Mixed success.
  await addBalance(userIds[2], 100_000, 50_000);
  const mixedSuccess = await createAttempt({ userId: userIds[2], amount: 350_000, useWallet: true, gatewayAvailable: true, outcome: "success" });
  assert.deepEqual(mixedSuccess.allocation, { bonusAmount: 50_000, cashAmount: 100_000, walletAmount: 150_000, gatewayAmount: 200_000 });

  // Mixed failure releases the reservation and preserves both buckets.
  await addBalance(userIds[3], 100_000, 50_000);
  await createAttempt({ userId: userIds[3], amount: 350_000, useWallet: true, gatewayAvailable: true, outcome: "failed" });
  assert.deepEqual(await getWalletSnapshot(userIds[3]).then((w) => ({ cash: w.cashBalance, bonus: w.bonusBalance, reserved: w.reservedTotal })), { cash: 100_000, bonus: 50_000, reserved: 0 });

  // Mixed refund returns exact source amounts.
  await prisma.$transaction((tx) => refundPaymentAndReconcile(tx, mixedSuccess.paymentId, { reason: "integration_refund" }));
  assert.deepEqual(await getWalletSnapshot(userIds[2]).then((w) => ({ cash: w.cashBalance, bonus: w.bonusBalance })), { cash: 100_000, bonus: 50_000 });

  // Two simultaneous wallet payments cannot spend the same balance twice.
  await addBalance(userIds[4], 100_000, 0);
  const concurrentPayments = await Promise.all([0, 1].map((index) => prisma.payment.create({
    data: { orderCode: `CON-${index}-${suffix}`, title: "concurrent", amount: 80_000, status: PaymentStatus.created, method: PaymentMethod.wallet, purpose: PaymentPurpose.need_support, mock: false, userId: userIds[4], needId },
  })));
  const results = await Promise.allSettled(concurrentPayments.map((payment) => prisma.$transaction(async (tx) => {
    await reserveWalletForPayment(tx, { userId: userIds[4], paymentId: payment.id, totalAmount: 80_000, gatewayAvailable: false, expiresAt: new Date(Date.now() + 60_000) });
    return finalizePaymentAttempt(tx, { paymentId: payment.id, outcome: "success" });
  })));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal((await getWalletSnapshot(userIds[4])).cashBalance, 20_000);

  // Account merge preserves both buckets and writes ledger entries.
  await addBalance(userIds[5], 40_000, 30_000);
  await addBalance(userIds[6], 10_000, 20_000);
  await prisma.$transaction((tx) => mergeWalletAccounts(tx, userIds[5], userIds[6]));
  assert.deepEqual(await getWalletSnapshot(userIds[6]).then((w) => ({ cash: w.cashBalance, bonus: w.bonusBalance })), { cash: 50_000, bonus: 50_000 });

  // Admin adjustment cannot reduce bonus below an active reservation.
  await addBalance(userIds[7], 0, 90_000);
  const adminPayment = await prisma.payment.create({ data: { orderCode: `ADM-${suffix}`, title: "admin reservation", amount: 70_000, status: PaymentStatus.pending_gateway, method: PaymentMethod.mixed, purpose: PaymentPurpose.need_support, mock: true, userId: userIds[7], needId } });
  await prisma.$transaction((tx) => reserveWalletForPayment(tx, { userId: userIds[7], paymentId: adminPayment.id, totalAmount: 70_000, gatewayAvailable: true, expiresAt: new Date(Date.now() + 60_000) }));
  const adjusted = await prisma.$transaction((tx) => adjustWalletBonus(tx, { userId: userIds[7], delta: -90_000, reason: "integration admin", actorAdminId: "test-admin", idempotencyKey: `admin-adjust:${suffix}` }));
  assert.equal(adjusted.after, 70_000);
});
