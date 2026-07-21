import {
  PaymentAllocationSource,
  PaymentStatus,
  Prisma,
  WalletBucket,
  WalletReservationStatus,
  WalletTransactionStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { planWalletPayment } from "@/lib/wallet/allocation";
import { buildPaymentRefundPlan } from "@/lib/payments/refund-policy";

type Tx = Prisma.TransactionClient;

type WalletAccountRow = {
  id: string;
  userId: string;
  cashBalance: number;
  bonusBalance: number;
  reservedCash: number;
  reservedBonus: number;
};

export class WalletGatewayRequiredError extends Error {
  constructor() {
    super("برای پرداخت بخش باقی‌مانده باید یک درگاه مجاز انتخاب کنی.");
  }
}

export class WalletBalanceChangedError extends Error {
  constructor() {
    super("موجودی کیف پول هم‌زمان تغییر کرده است؛ صفحه را تازه کن و دوباره تلاش کن.");
  }
}

export class WalletIdempotencyConflictError extends Error {
  constructor() {
    super("کلید یکتای عملیات کیف پول قبلاً با اطلاعات متفاوت استفاده شده است.");
  }
}

function jsonObject(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

async function lockWallet(tx: Tx, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`wallet:${userId}`}))`;
}

export async function ensureWalletAccount(tx: Tx, userId: string): Promise<WalletAccountRow> {
  const existing = await tx.walletAccount.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
      cashBalance: true,
      bonusBalance: true,
      reservedCash: true,
      reservedBonus: true,
    },
  });
  if (existing) return existing;

  // User.credit is a one-time migration source only. It is never synchronized
  // back and a database trigger rejects later writes to the legacy column.
  const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true, credit: true } });
  if (!user) throw new Error("کاربر کیف پول پیدا نشد.");
  const legacyBonus = Math.max(0, user.credit);
  const account = await tx.walletAccount.create({
    data: {
      userId,
      bonusBalance: legacyBonus,
      legacyCreditMigratedAt: new Date(),
    },
    select: {
      id: true,
      userId: true,
      cashBalance: true,
      bonusBalance: true,
      reservedCash: true,
      reservedBonus: true,
    },
  });
  if (legacyBonus > 0) {
    await tx.walletTransaction.create({
      data: {
        walletAccountId: account.id,
        userId,
        type: "legacy_credit_migration",
        bucket: WalletBucket.bonus,
        direction: "credit",
        amount: legacyBonus,
        status: WalletTransactionStatus.completed,
        referenceType: "user",
        referenceId: userId,
        idempotencyKey: `legacy-credit:${userId}`,
        cashBalanceAfter: account.cashBalance,
        bonusBalanceAfter: account.bonusBalance,
        reservedCashAfter: account.reservedCash,
        reservedBonusAfter: account.reservedBonus,
        description: "انتقال یک‌باره اعتبار قدیمی به کیف پول",
      },
    });
  }
  return account;
}

export async function getWalletSnapshot(userId: string) {
  return prisma.$transaction(async (tx) => {
    await lockWallet(tx, userId);
    const account = await ensureWalletAccount(tx, userId);
    return {
      ...account,
      availableCash: Math.max(0, account.cashBalance - account.reservedCash),
      availableBonus: Math.max(0, account.bonusBalance - account.reservedBonus),
      availableTotal: Math.max(0, account.cashBalance - account.reservedCash) + Math.max(0, account.bonusBalance - account.reservedBonus),
      totalBalance: account.cashBalance + account.bonusBalance,
      reservedTotal: account.reservedCash + account.reservedBonus,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function creditWallet(
  tx: Tx,
  input: {
    userId: string;
    bucket: WalletBucket;
    amount: number;
    type: string;
    paymentId?: string | null;
    referenceType?: string | null;
    referenceId?: string | null;
    idempotencyKey?: string | null;
    description?: string | null;
    metadata?: Prisma.InputJsonValue;
  },
) {
  const amount = Math.max(0, Math.trunc(input.amount));
  if (!amount) throw new Error("مبلغ واریز کیف پول باید بزرگ‌تر از صفر باشد.");
  await lockWallet(tx, input.userId);
  const account = await ensureWalletAccount(tx, input.userId);
  if (input.idempotencyKey) {
    const duplicate = await tx.walletTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (duplicate) {
      if (
        duplicate.userId !== input.userId
        || duplicate.bucket !== input.bucket
        || duplicate.amount !== amount
        || duplicate.direction !== "credit"
        || duplicate.type !== input.type
        || (duplicate.paymentId ?? null) !== (input.paymentId ?? null)
      ) throw new WalletIdempotencyConflictError();
      return duplicate;
    }
  }
  const nextCash = account.cashBalance + (input.bucket === WalletBucket.cash ? amount : 0);
  const nextBonus = account.bonusBalance + (input.bucket === WalletBucket.bonus ? amount : 0);
  await tx.walletAccount.update({
    where: { id: account.id },
    data: input.bucket === WalletBucket.cash
      ? { cashBalance: { increment: amount } }
      : { bonusBalance: { increment: amount } },
  });
  return tx.walletTransaction.create({
    data: {
      walletAccountId: account.id,
      userId: input.userId,
      paymentId: input.paymentId ?? null,
      type: input.type,
      bucket: input.bucket,
      direction: "credit",
      amount,
      status: WalletTransactionStatus.completed,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      cashBalanceAfter: nextCash,
      bonusBalanceAfter: nextBonus,
      reservedCashAfter: account.reservedCash,
      reservedBonusAfter: account.reservedBonus,
      description: input.description ?? null,
      metadata: input.metadata,
    },
  });
}

export async function recordPaymentAllocation(
  tx: Tx,
  paymentId: string,
  source: PaymentAllocationSource,
  amount: number,
) {
  const normalized = Math.max(0, Math.trunc(amount));
  const existing = await tx.paymentAllocation.findUnique({
    where: { paymentId_source: { paymentId, source } },
  });
  if (existing) {
    if (existing.amount !== normalized || normalized <= 0) {
      throw new WalletIdempotencyConflictError();
    }
    return existing;
  }
  if (!normalized) return null;
  return tx.paymentAllocation.create({ data: { paymentId, source, amount: normalized } });
}

export async function recordGatewayAllocation(tx: Tx, paymentId: string, amount: number) {
  return recordPaymentAllocation(tx, paymentId, PaymentAllocationSource.gateway, amount);
}

export async function creditWalletTopup(tx: Tx, input: { userId: string; paymentId: string; amount: number }) {
  return creditWallet(tx, {
    userId: input.userId,
    bucket: WalletBucket.cash,
    amount: input.amount,
    type: "topup",
    paymentId: input.paymentId,
    referenceType: "payment",
    referenceId: input.paymentId,
    idempotencyKey: `wallet-topup:${input.paymentId}`,
    description: "شارژ کیف پول",
  });
}

export async function refundWalletPaymentAllocations(tx: Tx, input: { userId: string; paymentId: string; reason: string }) {
  await lockWallet(tx, input.userId);
  const account = await ensureWalletAccount(tx, input.userId);
  const allocations = await tx.paymentAllocation.findMany({
    where: { paymentId: input.paymentId },
    select: { source: true, amount: true },
  });
  const plan = buildPaymentRefundPlan(allocations);
  const refunds = [
    { bucket: WalletBucket.bonus, amount: plan.walletBonusAmount },
    { bucket: WalletBucket.cash, amount: plan.walletCashAmount },
  ].filter((item) => item.amount > 0);

  let cashAfter = account.cashBalance;
  let bonusAfter = account.bonusBalance;
  for (const refund of refunds) {
    const key = `wallet-refund:${input.paymentId}:${refund.bucket}`;
    const duplicate = await tx.walletTransaction.findUnique({ where: { idempotencyKey: key } });
    if (duplicate) {
      if (duplicate.userId !== input.userId || duplicate.bucket !== refund.bucket || duplicate.amount !== refund.amount || duplicate.direction !== "credit") {
        throw new WalletIdempotencyConflictError();
      }
      continue;
    }
    if (refund.bucket === WalletBucket.cash) cashAfter += refund.amount;
    else bonusAfter += refund.amount;
    await tx.walletAccount.update({
      where: { id: account.id },
      data: refund.bucket === WalletBucket.cash
        ? { cashBalance: { increment: refund.amount } }
        : { bonusBalance: { increment: refund.amount } },
    });
    await tx.walletTransaction.create({
      data: {
        walletAccountId: account.id,
        userId: input.userId,
        paymentId: input.paymentId,
        type: "refund",
        bucket: refund.bucket,
        direction: "credit",
        amount: refund.amount,
        status: WalletTransactionStatus.completed,
        referenceType: "payment",
        referenceId: input.paymentId,
        idempotencyKey: key,
        cashBalanceAfter: cashAfter,
        bonusBalanceAfter: bonusAfter,
        reservedCashAfter: account.reservedCash,
        reservedBonusAfter: account.reservedBonus,
        description: input.reason,
        metadata: { refundPolicy: "same-source-v1" },
      },
    });
  }
  return plan;
}

export async function reverseWalletTopup(tx: Tx, input: { userId: string; paymentId: string; amount: number; reason: string }) {
  await lockWallet(tx, input.userId);
  const account = await ensureWalletAccount(tx, input.userId);
  const key = `wallet-topup-reversal:${input.paymentId}`;
  const duplicate = await tx.walletTransaction.findUnique({ where: { idempotencyKey: key } });
  if (duplicate) {
    if (duplicate.userId !== input.userId || duplicate.amount !== input.amount || duplicate.direction !== "debit" || duplicate.bucket !== WalletBucket.cash) {
      throw new WalletIdempotencyConflictError();
    }
    return duplicate;
  }
  const availableCash = account.cashBalance - account.reservedCash;
  if (availableCash < input.amount) {
    throw new Error("موجودی نقدی کیف پول برای بازگشت شارژ کافی نیست؛ ابتدا پرداخت‌های وابسته را بررسی کن.");
  }
  const cashAfter = account.cashBalance - input.amount;
  await tx.walletAccount.update({ where: { id: account.id }, data: { cashBalance: { decrement: input.amount } } });
  return tx.walletTransaction.create({
    data: {
      walletAccountId: account.id,
      userId: input.userId,
      paymentId: input.paymentId,
      type: "topup_reversal",
      bucket: WalletBucket.cash,
      direction: "debit",
      amount: input.amount,
      status: WalletTransactionStatus.completed,
      referenceType: "payment",
      referenceId: input.paymentId,
      idempotencyKey: key,
      cashBalanceAfter: cashAfter,
      bonusBalanceAfter: account.bonusBalance,
      reservedCashAfter: account.reservedCash,
      reservedBonusAfter: account.reservedBonus,
      description: input.reason,
    },
  });
}

export async function reserveWalletForPayment(
  tx: Tx,
  input: { userId: string; paymentId: string; totalAmount: number; gatewayAvailable: boolean; expiresAt: Date },
) {
  await lockWallet(tx, input.userId);
  const payment = await tx.payment.findUnique({
    where: { id: input.paymentId },
    select: { userId: true, amount: true },
  });
  if (!payment || payment.userId !== input.userId || payment.amount !== Math.trunc(input.totalAmount)) {
    throw new WalletIdempotencyConflictError();
  }
  const prior = await tx.walletReservation.findUnique({ where: { paymentId: input.paymentId } });
  if (prior) {
    if (prior.userId !== input.userId) {
      throw new WalletIdempotencyConflictError();
    }
    if (prior.status === WalletReservationStatus.active || prior.status === WalletReservationStatus.committed) return prior;
    throw new Error("رزرو قبلی این پرداخت بسته شده است و قابل استفاده مجدد نیست.");
  }

  const account = await ensureWalletAccount(tx, input.userId);
  const plan = planWalletPayment(input.totalAmount, account, true);
  if (plan.gatewayAmount > 0 && !input.gatewayAvailable) throw new WalletGatewayRequiredError();
  if (plan.walletAmount <= 0) return null;

  const changed = await tx.walletAccount.updateMany({
    where: {
      id: account.id,
      cashBalance: { gte: account.reservedCash + plan.cashAmount },
      bonusBalance: { gte: account.reservedBonus + plan.bonusAmount },
    },
    data: { reservedCash: { increment: plan.cashAmount }, reservedBonus: { increment: plan.bonusAmount } },
  });
  if (changed.count !== 1) throw new WalletBalanceChangedError();

  const reservation = await tx.walletReservation.create({
    data: {
      walletAccountId: account.id,
      userId: input.userId,
      paymentId: input.paymentId,
      cashAmount: plan.cashAmount,
      bonusAmount: plan.bonusAmount,
      status: WalletReservationStatus.active,
      expiresAt: input.expiresAt,
    },
  });
  const reservedCashAfter = account.reservedCash + plan.cashAmount;
  const reservedBonusAfter = account.reservedBonus + plan.bonusAmount;
  for (const hold of [
    { bucket: WalletBucket.bonus, amount: plan.bonusAmount },
    { bucket: WalletBucket.cash, amount: plan.cashAmount },
  ]) {
    if (hold.amount <= 0) continue;
    await tx.walletTransaction.create({
      data: {
        walletAccountId: account.id,
        userId: input.userId,
        paymentId: input.paymentId,
        type: "reservation_hold",
        bucket: hold.bucket,
        direction: "reserve",
        amount: hold.amount,
        status: WalletTransactionStatus.completed,
        referenceType: "wallet_reservation",
        referenceId: reservation.id,
        idempotencyKey: `wallet-reservation:${input.paymentId}:${hold.bucket}`,
        cashBalanceAfter: account.cashBalance,
        bonusBalanceAfter: account.bonusBalance,
        reservedCashAfter,
        reservedBonusAfter,
        affectsBalance: false,
        description: "رزرو موجودی برای پرداخت درگاه",
      },
    });
  }
  return reservation;
}

export async function commitWalletReservation(tx: Tx, paymentId: string) {
  const initial = await tx.walletReservation.findUnique({ where: { paymentId } });
  if (!initial) throw new Error("رزرو کیف پول برای این پرداخت پیدا نشد.");
  await lockWallet(tx, initial.userId);
  const reservation = await tx.walletReservation.findUnique({ where: { paymentId } });
  if (!reservation) throw new Error("رزرو کیف پول برای این پرداخت پیدا نشد.");
  if (reservation.status === WalletReservationStatus.committed) return reservation;
  if (reservation.status !== WalletReservationStatus.active) throw new Error("رزرو کیف پول دیگر فعال نیست.");
  if (reservation.expiresAt.getTime() <= Date.now()) {
    const expired = await releaseWalletReservation(tx, paymentId, WalletReservationStatus.expired);
    if (!expired) throw new Error("رزرو کیف پول برای این پرداخت پیدا نشد.");
    return expired;
  }

  const account = await tx.walletAccount.findUnique({
    where: { id: reservation.walletAccountId },
    select: { id: true, userId: true, cashBalance: true, bonusBalance: true, reservedCash: true, reservedBonus: true },
  });
  if (!account) throw new Error("حساب کیف پول پیدا نشد.");
  const finalCash = account.cashBalance - reservation.cashAmount;
  const finalBonus = account.bonusBalance - reservation.bonusAmount;
  const finalReservedCash = account.reservedCash - reservation.cashAmount;
  const finalReservedBonus = account.reservedBonus - reservation.bonusAmount;
  const changed = await tx.walletAccount.updateMany({
    where: {
      id: account.id,
      cashBalance: { gte: reservation.cashAmount },
      bonusBalance: { gte: reservation.bonusAmount },
      reservedCash: { gte: reservation.cashAmount },
      reservedBonus: { gte: reservation.bonusAmount },
    },
    data: {
      cashBalance: { decrement: reservation.cashAmount },
      bonusBalance: { decrement: reservation.bonusAmount },
      reservedCash: { decrement: reservation.cashAmount },
      reservedBonus: { decrement: reservation.bonusAmount },
    },
  });
  if (changed.count !== 1) throw new WalletBalanceChangedError();

  for (const debit of [
    { bucket: WalletBucket.bonus, source: PaymentAllocationSource.wallet_bonus, amount: reservation.bonusAmount, description: "پرداخت با اعتبار هدیه" },
    { bucket: WalletBucket.cash, source: PaymentAllocationSource.wallet_cash, amount: reservation.cashAmount, description: "پرداخت با موجودی نقدی کیف پول" },
  ]) {
    if (debit.amount <= 0) continue;
    await tx.walletTransaction.create({
      data: {
        walletAccountId: account.id,
        userId: reservation.userId,
        paymentId,
        type: "payment",
        bucket: debit.bucket,
        direction: "debit",
        amount: debit.amount,
        status: WalletTransactionStatus.completed,
        referenceType: "wallet_reservation",
        referenceId: reservation.id,
        idempotencyKey: `wallet-payment:${paymentId}:${debit.bucket}`,
        cashBalanceAfter: finalCash,
        bonusBalanceAfter: finalBonus,
        reservedCashAfter: finalReservedCash,
        reservedBonusAfter: finalReservedBonus,
        description: debit.description,
      },
    });
    await recordPaymentAllocation(tx, paymentId, debit.source, debit.amount);
  }
  return tx.walletReservation.update({
    where: { id: reservation.id },
    data: { status: WalletReservationStatus.committed, committedAt: new Date() },
  });
}

export async function releaseWalletReservation(
  tx: Tx,
  paymentId: string,
  finalStatus: typeof WalletReservationStatus.released | typeof WalletReservationStatus.expired = WalletReservationStatus.released,
) {
  const initial = await tx.walletReservation.findUnique({ where: { paymentId } });
  if (!initial) return null;
  await lockWallet(tx, initial.userId);
  const reservation = await tx.walletReservation.findUnique({ where: { paymentId } });
  if (!reservation || reservation.status !== WalletReservationStatus.active) return reservation;
  const account = await tx.walletAccount.findUnique({
    where: { id: reservation.walletAccountId },
    select: { cashBalance: true, bonusBalance: true, reservedCash: true, reservedBonus: true },
  });
  if (!account) throw new Error("حساب کیف پول پیدا نشد.");
  const finalReservedCash = account.reservedCash - reservation.cashAmount;
  const finalReservedBonus = account.reservedBonus - reservation.bonusAmount;
  const changed = await tx.walletAccount.updateMany({
    where: {
      id: reservation.walletAccountId,
      reservedCash: { gte: reservation.cashAmount },
      reservedBonus: { gte: reservation.bonusAmount },
    },
    data: { reservedCash: { decrement: reservation.cashAmount }, reservedBonus: { decrement: reservation.bonusAmount } },
  });
  if (changed.count !== 1) throw new WalletBalanceChangedError();
  for (const released of [
    { bucket: WalletBucket.bonus, amount: reservation.bonusAmount },
    { bucket: WalletBucket.cash, amount: reservation.cashAmount },
  ]) {
    if (released.amount <= 0) continue;
    await tx.walletTransaction.create({
      data: {
        walletAccountId: reservation.walletAccountId,
        userId: reservation.userId,
        paymentId,
        type: finalStatus === WalletReservationStatus.expired ? "reservation_expired" : "reservation_release",
        bucket: released.bucket,
        direction: "release",
        amount: released.amount,
        status: WalletTransactionStatus.completed,
        referenceType: "wallet_reservation",
        referenceId: reservation.id,
        idempotencyKey: `wallet-reservation-release:${paymentId}:${released.bucket}`,
        cashBalanceAfter: account.cashBalance,
        bonusBalanceAfter: account.bonusBalance,
        reservedCashAfter: finalReservedCash,
        reservedBonusAfter: finalReservedBonus,
        affectsBalance: false,
        description: finalStatus === WalletReservationStatus.expired ? "انقضای رزرو پرداخت" : "آزادسازی رزرو پرداخت ناموفق",
      },
    });
  }
  return tx.walletReservation.update({
    where: { id: reservation.id },
    data: { status: finalStatus, releasedAt: new Date() },
  });
}

export async function releaseExpiredWalletReservations(input: { now?: Date; limit?: number; deadlineAt?: number } = {}) {
  const now = input.now ?? new Date();
  const limit = Math.min(200, Math.max(1, Math.trunc(input.limit ?? 50)));
  const rows = await prisma.walletReservation.findMany({
    where: { status: WalletReservationStatus.active, expiresAt: { lte: now } },
    orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
    take: limit,
    select: { paymentId: true },
  });
  let released = 0;
  for (const row of rows) {
    if (input.deadlineAt && Date.now() >= input.deadlineAt) break;
    if (!row.paymentId) continue;
    const result = await prisma.$transaction(async (tx) => {
      const reservation = await releaseWalletReservation(tx, row.paymentId!, WalletReservationStatus.expired);
      if (reservation?.status === WalletReservationStatus.expired) {
        await tx.payment.updateMany({
          where: { id: row.paymentId!, status: { in: [PaymentStatus.created, PaymentStatus.pending_gateway] } },
          data: { status: PaymentStatus.failed, failedAt: now },
        });
      }
      return reservation;
    });
    if (result?.status === WalletReservationStatus.expired) released += 1;
  }
  return { checked: rows.length, released };
}

export async function adjustWalletBonus(
  tx: Tx,
  input: {
    userId: string;
    delta: number;
    reason: string;
    actorAdminId?: string | null;
    idempotencyKey?: string | null;
  },
) {
  await lockWallet(tx, input.userId);
  const account = await ensureWalletAccount(tx, input.userId);
  if (input.idempotencyKey) {
    const duplicate = await tx.walletTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (duplicate) {
      const duplicateRequestedDelta = Number(jsonObject(duplicate.metadata).requestedDelta);
      if (
        duplicate.userId !== input.userId
        || duplicate.bucket !== WalletBucket.bonus
        || duplicate.type !== "admin_adjustment"
        || (Number.isFinite(duplicateRequestedDelta) && duplicateRequestedDelta !== Math.trunc(input.delta))
      ) throw new WalletIdempotencyConflictError();
      return { before: account.bonusBalance, after: duplicate.bonusBalanceAfter, delta: duplicate.direction === "credit" ? duplicate.amount : -duplicate.amount, transaction: duplicate };
    }
  }
  const requested = Math.trunc(input.delta);
  const after = Math.max(account.reservedBonus, account.bonusBalance + requested);
  const applied = after - account.bonusBalance;
  if (applied === 0) {
    return { before: account.bonusBalance, after, delta: 0, transaction: null };
  }
  await tx.walletAccount.update({ where: { id: account.id }, data: { bonusBalance: after } });
  const transaction = await tx.walletTransaction.create({
    data: {
      walletAccountId: account.id,
      userId: input.userId,
      type: "admin_adjustment",
      bucket: WalletBucket.bonus,
      direction: applied > 0 ? "credit" : "debit",
      amount: Math.abs(applied),
      status: WalletTransactionStatus.completed,
      referenceType: "admin",
      referenceId: input.actorAdminId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      cashBalanceAfter: account.cashBalance,
      bonusBalanceAfter: after,
      reservedCashAfter: account.reservedCash,
      reservedBonusAfter: account.reservedBonus,
      description: input.reason,
      metadata: { actorAdminId: input.actorAdminId ?? null, requestedDelta: requested },
    },
  });
  return { before: account.bonusBalance, after, delta: applied, transaction };
}

export async function mergeWalletAccounts(tx: Tx, sourceUserId: string, targetUserId: string) {
  for (const userId of [sourceUserId, targetUserId].sort()) await lockWallet(tx, userId);
  const source = await ensureWalletAccount(tx, sourceUserId);
  const target = await ensureWalletAccount(tx, targetUserId);
  if (source.reservedCash || source.reservedBonus) throw new Error("حساب مبدا رزرو فعال کیف پول دارد و فعلاً قابل ادغام نیست.");
  if (!source.cashBalance && !source.bonusBalance) return;

  const nextCash = target.cashBalance + source.cashBalance;
  const nextBonus = target.bonusBalance + source.bonusBalance;

  if (source.cashBalance > 0) {
    await tx.walletTransaction.create({
      data: {
        walletAccountId: source.id, userId: sourceUserId, type: "account_merge", bucket: WalletBucket.cash,
        direction: "debit", amount: source.cashBalance, status: WalletTransactionStatus.completed,
        referenceType: "user", referenceId: targetUserId,
        idempotencyKey: `wallet-merge:${sourceUserId}:${targetUserId}:source-cash`,
        cashBalanceAfter: 0, bonusBalanceAfter: source.bonusBalance, reservedCashAfter: 0, reservedBonusAfter: 0,
        description: "انتقال موجودی نقدی به حساب ادغام‌شده",
      },
    });
  }
  if (source.bonusBalance > 0) {
    await tx.walletTransaction.create({
      data: {
        walletAccountId: source.id, userId: sourceUserId, type: "account_merge", bucket: WalletBucket.bonus,
        direction: "debit", amount: source.bonusBalance, status: WalletTransactionStatus.completed,
        referenceType: "user", referenceId: targetUserId,
        idempotencyKey: `wallet-merge:${sourceUserId}:${targetUserId}:source-bonus`,
        cashBalanceAfter: 0, bonusBalanceAfter: 0, reservedCashAfter: 0, reservedBonusAfter: 0,
        description: "انتقال اعتبار هدیه به حساب ادغام‌شده",
      },
    });
  }

  await tx.walletAccount.update({ where: { id: source.id }, data: { cashBalance: 0, bonusBalance: 0 } });
  await tx.walletAccount.update({
    where: { id: target.id },
    data: { cashBalance: { increment: source.cashBalance }, bonusBalance: { increment: source.bonusBalance } },
  });

  if (source.cashBalance > 0) {
    await tx.walletTransaction.create({
      data: {
        walletAccountId: target.id, userId: targetUserId, type: "account_merge", bucket: WalletBucket.cash,
        direction: "credit", amount: source.cashBalance, status: WalletTransactionStatus.completed,
        referenceType: "user", referenceId: sourceUserId,
        idempotencyKey: `wallet-merge:${sourceUserId}:${targetUserId}:target-cash`,
        cashBalanceAfter: nextCash, bonusBalanceAfter: target.bonusBalance, reservedCashAfter: target.reservedCash, reservedBonusAfter: target.reservedBonus,
        description: "انتقال موجودی نقدی از حساب ادغام‌شده",
      },
    });
  }
  if (source.bonusBalance > 0) {
    await tx.walletTransaction.create({
      data: {
        walletAccountId: target.id, userId: targetUserId, type: "account_merge", bucket: WalletBucket.bonus,
        direction: "credit", amount: source.bonusBalance, status: WalletTransactionStatus.completed,
        referenceType: "user", referenceId: sourceUserId,
        idempotencyKey: `wallet-merge:${sourceUserId}:${targetUserId}:target-bonus`,
        cashBalanceAfter: nextCash, bonusBalanceAfter: nextBonus, reservedCashAfter: target.reservedCash, reservedBonusAfter: target.reservedBonus,
        description: "انتقال اعتبار هدیه از حساب ادغام‌شده",
      },
    });
  }
}

/** Named boundary for callers that prefer an explicit service object. */
export const WalletLedgerService = {
  ensureWalletAccount,
  getWalletSnapshot,
  creditWallet,
  creditWalletTopup,
  reserveWalletForPayment,
  commitWalletReservation,
  releaseWalletReservation,
  releaseExpiredWalletReservations,
  refundWalletPaymentAllocations,
  reverseWalletTopup,
  adjustWalletBonus,
  mergeWalletAccounts,
  recordGatewayAllocation,
  recordPaymentAllocation,
} as const;
