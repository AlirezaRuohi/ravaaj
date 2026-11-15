import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { Prisma, PaymentPurpose, PaymentMethod, PaymentStatus } from "@prisma/client";
import { validateManualCampaignApproval, completeManualCampaignApproval, ManualCampaignApprovalBlocked } from "@/lib/payments/manual-campaign-approval";
import { persistPaymentLifecycleNotification } from "@/lib/notifications/phase4-events";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { finalizePaymentAttempt } from "@/lib/payments/payment-lifecycle";
import { reconcileNeedFinancials } from "@/lib/payments/reconciliation";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت رواج ارسال شود." }, { status: 403 });
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ message: "ابتدا وارد پنل ادمین شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "admin-card-transfer-review", identifier: admin.adminId, limit: 50, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await readBoundedJsonObject(request, 3000);
  if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status });
  const data = body.value;
  if (Object.keys(data).some((key) => !["decision", "bankReference", "reason", "bankChecked"].includes(key))) {
    return NextResponse.json({ message: "فیلد ناشناخته در تصمیم مالی." }, { status: 400 });
  }
  if (data.decision !== "approve" && data.decision !== "reject") return NextResponse.json({ message: "تصمیم معتبر نیست." }, { status: 400 });
  const approval = data.decision === "approve";
  if (!hasPermission(admin, approval ? "payments.verify" : "payments.flag")) {
    return NextResponse.json({ message: "مجوز تصمیم مالی را نداری." }, { status: 403 });
  }
  const reference = typeof data.bankReference === "string" ? data.bankReference.trim().toUpperCase() : "";
  const reason = typeof data.reason === "string" ? data.reason.trim() : "";
  if (approval && (data.bankChecked !== true || reference.length < 6 || reference.length > 100 || !/^[\p{L}\p{N} _/-]+$/u.test(reference))) {
    return NextResponse.json({ message: "برای تأیید، واریز را در صورت‌حساب بانک بررسی کن و شناسه یکتای تراکنش بانکی را وارد کن." }, { status: 400 });
  }
  if (!approval && (reason.length < 5 || reason.length > 1000)) {
    return NextResponse.json({ message: "علت رد پرداخت را حداقل در ۵ نویسه مشخص کن." }, { status: 400 });
  }
  const { id } = await params;
  if (!id || id.length > 100) return NextResponse.json({ message: "شناسه نامعتبر است." }, { status: 400 });
  const row = await prisma.cardTransferTopup.findUnique({
    where: { id }, include: { user: { select: { status: true } }, payment: true },
  });
  if (!row) return NextResponse.json({ message: "درخواست پیدا نشد." }, { status: 404 });
  if (row.status !== "pending_review" || !row.receiptBlobPath || !row.receiptHash || !row.submittedAt) {
    return NextResponse.json({ message: "فقط رسید ثبت‌شده و در انتظار بررسی قابل تصمیم‌گیری است." }, { status: 409 });
  }
  if ((row.payment.purpose !== PaymentPurpose.wallet_topup && row.payment.purpose !== PaymentPurpose.campaign_support && row.payment.purpose !== PaymentPurpose.need_support) || row.payment.method !== PaymentMethod.manual_card_to_card) {
    return NextResponse.json({ message: "نوع پرداخت دستی قابل بررسی نیست." }, { status: 409 });
  }
  if (approval && row.user.status !== "active") {
    return NextResponse.json({ message: "حساب کاربر فعال نیست. تأیید مالی تا بررسی وضعیت حساب متوقف است." }, { status: 409 });
  }
  try {
    await prisma.$transaction(async (tx) => {
      const manualCampaign = approval && row.payment.purpose === PaymentPurpose.campaign_support
        ? await validateManualCampaignApproval(tx, row.payment)
        : null;
      let needSlug: string | null = null;
      if (approval && row.payment.purpose === PaymentPurpose.need_support) {
        if (!row.payment.needId || !row.payment.userId) throw new ManualCampaignApprovalBlocked("پرداخت نیاز معتبر نیست.");
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`need-payment:${row.payment.needId}`}))`;
        const need = await tx.need.findUnique({
          where: { id: row.payment.needId },
          select: { slug: true, contentKind: true, status: true, metadata: true },
        });
        const metadata = need?.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata)
          ? need.metadata as Record<string, unknown> : {};
        if (!need || need.contentKind !== "need" || !["approved", "published"].includes(need.status) || metadata.allowPublic === false) {
          throw new ManualCampaignApprovalBlocked("این نیاز دیگر عمومی نیست. وجه دریافت‌شده باید جداگانه بررسی و در صورت لزوم بازپرداخت شود.");
        }
        needSlug = need.slug;
      }
      const changed = await tx.cardTransferTopup.updateMany({
        where: { id, status: "pending_review", receiptBlobPath: { not: null } },
        data: {
          status: approval ? "approved" : "rejected",
          reviewedAt: new Date(), reviewedByAdminId: admin.adminId,
          reviewReason: approval ? null : reason,
          bankReference: approval ? reference : null,
        },
      });
      if (changed.count !== 1) throw new Error("CARD_TRANSFER_ALREADY_REVIEWED");
      const payment = await tx.payment.findFirst({
        where: { id: row.paymentId, userId: row.userId, amount: row.amount, status: PaymentStatus.pending_gateway },
        select: { id: true },
      });
      if (!payment) throw new Error("CARD_TRANSFER_PAYMENT_CONFLICT");
      const result = await finalizePaymentAttempt(tx, {
        paymentId: row.paymentId,
        outcome: approval ? "success" : "failed",
        metadataPatch: { manualReviewRequired: true, bankReference: approval ? reference : null },
      });
      if (result.duplicate || result.payment.status !== (approval ? PaymentStatus.success : PaymentStatus.failed)) throw new Error("CARD_TRANSFER_PAYMENT_CONFLICT");
      if (approval) await tx.payment.update({ where: { id: row.paymentId }, data: { gatewayRef: reference } });
      if (manualCampaign) await completeManualCampaignApproval(tx, row.payment, manualCampaign);
      if (needSlug) await reconcileNeedFinancials(tx, needSlug);
      await persistPaymentLifecycleNotification(tx, {
        id: row.paymentId, userId: row.userId, status: result.payment.status,
        amount: row.amount, orderCode: result.payment.orderCode, title: row.payment.title,
      });
      await appendAdminAudit(tx, {
        actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
      }, {
        actionType: approval ? "card_transfer_approved" : "card_transfer_rejected",
        targetEntity: "cardTransferTopup", targetId: id,
        before: { status: "pending_review", amount: row.amount, userId: row.userId },
        after: { status: approval ? "approved" : "rejected", amount: row.amount, bankReference: approval ? reference : null },
        reason: approval ? "بانک بررسی و تراکنش دریافت‌شده تأیید شد." : reason,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20000 });
    return NextResponse.json({
      ok: true, status: approval ? "approved" : "rejected",
      message: approval ? (row.payment.purpose === PaymentPurpose.campaign_support ? "واریز تأیید شد و حمایت به همراهی اختصاص یافت." : row.payment.purpose === PaymentPurpose.need_support ? "واریز تأیید شد و حمایت مالی در نیاز ثبت شد؛ وجه به ثبت‌کننده نیاز منتقل نشده است." : "واریز تأیید شد و کیف پول دقیقاً یک بار شارژ شد.") : "رسید رد شد؛ در صورت دریافت واقعی وجه، بازپرداخت باید جداگانه بررسی شود.",
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ message: "این شناسه تراکنش بانکی قبلاً برای شارژ دیگری استفاده شده است." }, { status: 409 });
    }
    if (error instanceof ManualCampaignApprovalBlocked) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    if (error instanceof Error && error.message.startsWith("CARD_TRANSFER_")) {
      return NextResponse.json({ message: "این درخواست قبلاً بررسی شده یا وضعیت پرداخت تغییر کرده است." }, { status: 409 });
    }
    throw error;
  }

  });
}
