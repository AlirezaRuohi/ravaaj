import { NextResponse } from "next/server";
import { PaymentPurpose, PaymentStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getWalletSnapshot } from "@/lib/wallet/service";

export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  topup: "شارژ کیف پول",
  payment: "پرداخت با کیف پول",
  refund: "بازگشت وجه",
  referral_reward: "پاداش دعوت",
  promotion: "اعتبار تبلیغاتی",
  admin_adjustment: "تنظیم اعتبار توسط پشتیبانی",
  compensation: "اعتبار جبرانی",
  legacy_credit_migration: "انتقال اعتبار قدیمی",
  account_merge: "انتقال از حساب ادغام‌شده",
  topup_reversal: "برگشت شارژ کیف پول",
  reservation_hold: "رزرو برای پرداخت",
  reservation_release: "آزادسازی رزرو",
  reservation_expired: "انقضای رزرو",
  seed_bonus: "اعتبار هدیه اولیه",
};

function projectWallet(wallet: Awaited<ReturnType<typeof getWalletSnapshot>>) {
  return {
      cashBalance: wallet.cashBalance,
      bonusBalance: wallet.bonusBalance,
      reservedCash: wallet.reservedCash,
      reservedBonus: wallet.reservedBonus,
      availableCash: wallet.availableCash,
      availableBonus: wallet.availableBonus,
      availableTotal: wallet.availableTotal,
      totalBalance: wallet.totalBalance,
      reservedTotal: wallet.reservedTotal,
    };
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ loggedIn: false, wallet: null, transactions: [] }, { status: 401 });
  const url = new URL(request.url);
  if (url.searchParams.get("summary") === "1") {
    const wallet = await getWalletSnapshot(userId);
    return NextResponse.json({ loggedIn: true, wallet: projectWallet(wallet) }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const take = Math.min(100, Math.max(10, Number(url.searchParams.get("take")) || 50));
  const [wallet, transactions, topupAttempts] = await Promise.all([
    getWalletSnapshot(userId),
    prisma.walletTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      select: {
        id: true,
        type: true,
        bucket: true,
        direction: true,
        amount: true,
        status: true,
        description: true,
        referenceType: true,
        referenceId: true,
        affectsBalance: true,
        cashBalanceAfter: true,
        bonusBalanceAfter: true,
        reservedCashAfter: true,
        reservedBonusAfter: true,
        payment: { select: { orderCode: true, title: true, status: true, purpose: true, gatewayRef: true } },
        createdAt: true,
      },
    }),
    prisma.payment.findMany({
      where: {
        userId,
        purpose: PaymentPurpose.wallet_topup,
        status: { in: [PaymentStatus.created, PaymentStatus.pending_gateway, PaymentStatus.failed] },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      select: { id: true, orderCode: true, title: true, amount: true, status: true, gatewayRef: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({
    loggedIn: true,
    wallet: projectWallet(wallet),
    transactions: [
      ...transactions.map((row) => ({
        id: row.id,
        type: row.type,
        typeLabel: TYPE_LABELS[row.type] ?? row.description ?? "تراکنش کیف پول",
        bucket: row.bucket,
        bucketLabel: row.bucket === "cash" ? "موجودی نقدی" : "اعتبار هدیه",
        direction: row.direction,
        amount: row.amount,
        status: row.status,
        description: row.description,
        trackingId: `WTX-${row.id.slice(-10).toUpperCase()}`,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        affectsBalance: row.affectsBalance,
        cashBalanceAfter: row.cashBalanceAfter,
        bonusBalanceAfter: row.bonusBalanceAfter,
        reservedCashAfter: row.reservedCashAfter,
        reservedBonusAfter: row.reservedBonusAfter,
        orderCode: row.payment?.orderCode ?? null,
        paymentTitle: row.payment?.title ?? null,
        paymentStatus: row.payment?.status ?? null,
        gatewayRef: row.payment?.gatewayRef ?? null,
        receiptHref: row.payment?.orderCode && row.payment.status === PaymentStatus.failed
          ? `/payment/failed?order=${encodeURIComponent(row.payment.orderCode)}`
          : row.payment?.orderCode
            && (row.payment.status === PaymentStatus.success || row.payment.status === PaymentStatus.refunded)
            ? `/payment/success?order=${encodeURIComponent(row.payment.orderCode)}`
            : null,
        effectiveStatus: row.payment?.status === PaymentStatus.failed
          ? "failed"
          : row.type === "reservation_hold" && row.payment?.status === PaymentStatus.pending_gateway
            ? "pending"
            : row.status,
        createdAt: row.createdAt.toISOString(),
      })),
      ...topupAttempts.map((payment) => ({
        id: `payment-${payment.id}`,
        type: payment.status === PaymentStatus.failed ? "topup_failed" : "topup_pending",
        typeLabel: payment.status === PaymentStatus.failed ? "شارژ ناموفق کیف پول" : "شارژ در انتظار کیف پول",
        bucket: "cash",
        bucketLabel: "موجودی نقدی",
        direction: "attempt",
        amount: payment.amount,
        status: payment.status,
        description: payment.status === PaymentStatus.failed
          ? "درگاه این شارژ را تأیید نکرد و موجودی کیف پول تغییری نکرد."
          : "نتیجه نهایی درگاه هنوز ثبت نشده و مبلغی به کیف پول اضافه نشده است.",
        trackingId: `PAY-${payment.id.slice(-10).toUpperCase()}`,
        referenceType: "payment",
        referenceId: payment.id,
        affectsBalance: false,
        cashBalanceAfter: null,
        bonusBalanceAfter: null,
        reservedCashAfter: null,
        reservedBonusAfter: null,
        orderCode: payment.orderCode,
        paymentTitle: payment.title,
        paymentStatus: payment.status,
        gatewayRef: payment.gatewayRef,
        receiptHref: payment.status === PaymentStatus.failed
          ? `/payment/failed?order=${encodeURIComponent(payment.orderCode)}`
          : null,
        effectiveStatus: payment.status === PaymentStatus.failed ? "failed" : "pending",
        createdAt: payment.createdAt.toISOString(),
      })),
    ]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, take),
  });
}
