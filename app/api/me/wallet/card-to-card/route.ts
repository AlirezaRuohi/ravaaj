import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { verifyWalletTopupAttemptToken } from "@/lib/payments/topup-attempt";
import { CARD_TRANSFER_WINDOW_MS, cardTransferAttemptKey, cardTransferStatus, normalizeCardNumber } from "@/lib/payments/card-transfer";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { CAMPAIGN_PAYMENT_MAX, CAMPAIGN_PAYMENT_MIN } from "@/lib/campaign-rules";
import { getWorkspaceMembership } from "@/lib/workspaces/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای مشاهده روش پرداخت وارد شو." }, { status: 401 });
  const [config, rows] = await Promise.all([
    prisma.cardTransferConfig.findUnique({ where: { id: "main" } }),
    prisma.cardTransferTopup.findMany({ where: { userId, payment: { purpose: PaymentPurpose.wallet_topup } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, amount: true, status: true, expiresAt: true, submittedAt: true, createdAt: true } }),
  ]);
  const enabled = Boolean(config?.enabled && normalizeCardNumber(config.cardNumber) && config.cardholderName && config.bankName && privateBlobCommandOptions());
  return NextResponse.json({
    available: enabled,
    topups: rows.map((row) => ({ ...row, status: cardTransferStatus(row) })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت رواج ارسال شود." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای کارت‌به‌کارت ابتدا وارد شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "card-transfer-topup-start", identifier: userId + ":" + getClientIp(request), limit: 8, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const parsed = await readBoundedJsonObject(request, 3000);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status });
  const body = parsed.value;
  if (Object.keys(body).some((key) => !["amount", "attemptToken"].includes(key)) || typeof body.attemptToken !== "string" || body.attemptToken.length > 2000) {
    return NextResponse.json({ message: "درخواست شارژ معتبر نیست." }, { status: 400 });
  }
  const amount = body.amount;
  if (!Number.isSafeInteger(amount) || Number(amount) < CAMPAIGN_PAYMENT_MIN || Number(amount) > CAMPAIGN_PAYMENT_MAX) {
    return NextResponse.json({ message: "مبلغ شارژ معتبر نیست." }, { status: 400 });
  }
  const attempt = verifyWalletTopupAttemptToken(body.attemptToken, { userId, amount: amount as number });
  if (!attempt || attempt.expiresAt * 1000 <= Date.now()) {
    return NextResponse.json({ message: "مهلت شروع پرداخت تمام شده است؛ دوباره از کیف پول شروع کن." }, { status: 410 });
  }
  const [config, user] = await Promise.all([
    prisma.cardTransferConfig.findUnique({ where: { id: "main" } }),
    prisma.user.findUnique({ where: { id: userId }, select: { status: true } }),
  ]);
  if (user?.status !== "active") return NextResponse.json({ message: "حساب کاربری مجاز به شروع شارژ نیست." }, { status: 403 });
  const cardNumber = normalizeCardNumber(config?.cardNumber);
  if (!config?.enabled || !cardNumber || !config.cardholderName || !config.bankName || !privateBlobCommandOptions()) {
    return NextResponse.json({ message: "کارت‌به‌کارت در حال حاضر فعال نیست." }, { status: 503 });
  }
  const idempotencyKey = cardTransferAttemptKey(body.attemptToken);
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { cardTransferTopup: { select: { id: true } } } });
  if (existing?.cardTransferTopup) return NextResponse.json({ ok: true, id: existing.cardTransferTopup.id });
  const personalMembership = await getWorkspaceMembership(userId, "ws_personal_" + userId);
  if (
    !personalMembership
    || personalMembership.status !== "active"
    || personalMembership.role !== WorkspaceMemberRole.owner
    || personalMembership.workspace.type !== WorkspaceType.personal
    || personalMembership.workspace.status !== "active"
    || personalMembership.workspace.createdByUserId !== userId
  ) {
    return NextResponse.json({ message: "فضای کاری شخصی معتبر برای پرداخت پیدا نشد؛ وضعیت حساب را بررسی کن." }, { status: 409 });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderCode: "RVJ-CARD-" + crypto.randomBytes(12).toString("hex").toUpperCase(),
          title: "شارژ کیف پول با کارت‌به‌کارت",
          amount: amount as number,
          currency: "IRT",
          status: PaymentStatus.pending_gateway,
          method: PaymentMethod.manual_card_to_card,
          purpose: PaymentPurpose.wallet_topup,
          mock: false,
          userId,
          billingWorkspaceId: personalMembership.workspace.id,
          idempotencyKey,
          metadata: { manualReviewRequired: true },
        },
      });
      return tx.cardTransferTopup.create({
        data: {
          userId, paymentId: payment.id, amount: amount as number,
          cardNumber, cardholderName: config.cardholderName!, bankName: config.bankName,
          status: "awaiting_receipt", expiresAt: new Date(Date.now() + CARD_TRANSFER_WINDOW_MS),
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return NextResponse.json({ ok: true, id: result.id }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { cardTransferTopup: { select: { id: true } } } });
      if (duplicate?.cardTransferTopup) return NextResponse.json({ ok: true, id: duplicate.cardTransferTopup.id });
    }
    throw error;
  }
}
