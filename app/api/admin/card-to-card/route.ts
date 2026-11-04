import { NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { PaymentPurpose } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { cardTransferStatus, validateCardTransferSettings } from "@/lib/payments/card-transfer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session || !hasPermission(session, ["payments.view", "payments.verify"])) {
    return NextResponse.json({ message: "مجوز مشاهده پرداخت‌های دستی را نداری." }, { status: 403 });
  }
  const url = new URL(request.url);
  const page = Math.min(10000, Math.max(1, Number(url.searchParams.get("page")) || 1));
  const size = 30;
  const filter = url.searchParams.get("status") || "all";
  if (!["all", "awaiting_receipt", "pending_review", "approved", "rejected", "expired"].includes(filter)) {
    return NextResponse.json({ message: "فیلتر وضعیت معتبر نیست." }, { status: 400 });
  }
  const where = filter === "all" ? {} : filter === "expired" ? { status: "awaiting_receipt", expiresAt: { lte: new Date() } } : filter === "awaiting_receipt" ? { status: "awaiting_receipt", expiresAt: { gt: new Date() } } : { status: filter };
  const [config, rows, total] = await Promise.all([
    prisma.cardTransferConfig.findUnique({ where: { id: "main" } }),
    prisma.cardTransferTopup.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * size, take: size,
      include: { user: { select: { name: true, email: true, phone: true } }, payment: { select: { orderCode: true, purpose: true, campaign: { select: { title: true, slug: true } }, need: { select: { title: true, slug: true } } } } },
    }),
    prisma.cardTransferTopup.count({ where }),
  ]);
  return NextResponse.json({
    config: config ? { enabled: config.enabled, cardNumber: config.cardNumber ?? "", cardholderName: config.cardholderName ?? "", bankName: config.bankName ?? "" } : { enabled: false, cardNumber: "", cardholderName: "", bankName: "" },
    canConfigure: hasPermission(session, "settings.manage"),
    storageReady: Boolean(privateBlobCommandOptions()),
    total, page, size,
    rows: rows.map((row) => ({
      id: row.id, userId: row.userId, user: row.user, orderCode: row.payment.orderCode,
      purpose: row.payment.purpose === PaymentPurpose.campaign_support ? "campaign_support" : row.payment.purpose === PaymentPurpose.need_support ? "need_support" : "wallet_topup",
      campaignTitle: row.payment.campaign?.title ?? null, campaignSlug: row.payment.campaign?.slug ?? null,
      needTitle: row.payment.need?.title ?? null, needSlug: row.payment.need?.slug ?? null,
      amount: row.amount, status: cardTransferStatus(row), expiresAt: row.expiresAt,
      submittedAt: row.submittedAt, reviewedAt: row.reviewedAt, reviewedByAdminId: row.reviewedByAdminId,
      transferReference: row.transferReference, bankReference: row.bankReference, reviewReason: row.reviewReason,
      hasReceipt: Boolean(row.receiptBlobPath), createdAt: row.createdAt,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت رواج ارسال شود." }, { status: 403 });
  const session = await getAdminSession();
  if (!session || !hasPermission(session, "settings.manage")) {
    return NextResponse.json({ message: "فقط مدیر دارای دسترسی تنظیمات می‌تواند کارت مقصد را تغییر دهد." }, { status: 403 });
  }
  const limit = await consumeRateLimit({ namespace: "admin-card-transfer-settings", identifier: session.adminId, limit: 20, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await readBoundedJsonObject(request, 2000);
  if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status });
  const input = validateCardTransferSettings(body.value);
  if (!input) return NextResponse.json({ message: "شماره کارت معتبر ۱۶ رقمی، نام صاحب کارت و نام بانک را کامل وارد کن." }, { status: 400 });
  if (input.enabled && !privateBlobCommandOptions()) {
    return NextResponse.json({ message: "فضای امن نگهداری رسید فعال نیست. قبل از فعال‌سازی، تنظیمات Private Blob را تکمیل کن." }, { status: 409 });
  }
  const previous = await prisma.cardTransferConfig.findUnique({ where: { id: "main" } });
  const saved = await prisma.cardTransferConfig.upsert({
    where: { id: "main" },
    create: { id: "main", ...input, updatedById: session.adminId },
    update: { ...input, updatedById: session.adminId },
  });
  await writeAdminAudit({
    actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  }, {
    actionType: "card_transfer_settings_update", targetEntity: "cardTransferConfig", targetId: "main",
    before: previous ? { enabled: previous.enabled, cardNumber: previous.cardNumber, bankName: previous.bankName, cardholderName: previous.cardholderName } : {},
    after: { enabled: saved.enabled, cardNumber: saved.cardNumber, bankName: saved.bankName, cardholderName: saved.cardholderName },
  });
  return NextResponse.json({ ok: true, enabled: saved.enabled });
}
