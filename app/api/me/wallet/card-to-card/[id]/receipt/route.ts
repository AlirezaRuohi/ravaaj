import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { del, get, put } from "@vercel/blob";
import { PaymentPurpose, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import { CARD_TRANSFER_MAX_RECEIPT_BYTES, cardTransferReceiptHash, validReceiptContent } from "@/lib/payments/card-transfer";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  if (!userId && !admin) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const { id } = await params;
  if (id.length > 100) return NextResponse.json({ message: "شناسه معتبر نیست." }, { status: 400 });
  const row = await prisma.cardTransferTopup.findUnique({ where: { id }, select: { userId: true, receiptBlobPath: true, receiptType: true } });
  if (!row || !row.receiptBlobPath) return NextResponse.json({ message: "رسیدی ثبت نشده است." }, { status: 404 });
  if (row.userId !== userId && !(admin && hasPermission(admin, ["payments.view", "payments.verify"]))) {
    return NextResponse.json({ message: "اجازه مشاهده رسید را نداری." }, { status: 403 });
  }
  const response = await get(row.receiptBlobPath, { access: "private", ...requirePrivateBlobCommandOptions() });
  if (!response || response.statusCode !== 200) return NextResponse.json({ message: "فایل رسید در دسترس نیست." }, { status: 404 });
  return new Response(response.stream, {
    headers: {
      "Content-Type": row.receiptType ?? "application/octet-stream",
      "Content-Disposition": "inline; filename=receipt",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}

export async function POST(request: Request, { params }: Params) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت رواج ارسال شود." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت رسید ابتدا وارد شو." }, { status: 401 });
  const { id } = await params;
  if (id.length > 100) return NextResponse.json({ message: "شناسه معتبر نیست." }, { status: 400 });
  const limit = await consumeRateLimit({ namespace: "card-transfer-receipt", identifier: userId + ":" + getClientIp(request), limit: 10, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const headerLength = Number(request.headers.get("content-length") ?? 0);
  if (headerLength > CARD_TRANSFER_MAX_RECEIPT_BYTES + 500_000) return NextResponse.json({ message: "حجم فایل رسید نباید بیشتر از ۵ مگابایت باشد." }, { status: 413 });
  const current = await prisma.cardTransferTopup.findFirst({ where: { id, userId }, select: { id: true, status: true, expiresAt: true, payment: { select: { purpose: true } } } });
  if (!current) return NextResponse.json({ message: "درخواست پیدا نشد." }, { status: 404 });
  if (current.status !== "awaiting_receipt") return NextResponse.json({ message: "برای این درخواست رسید قبلاً ثبت شده یا پرونده بسته شده است." }, { status: 409 });
  if (current.expiresAt <= new Date()) return NextResponse.json({ message: "مهلت ۱۵ دقیقه‌ای ارسال رسید به پایان رسیده است؛ شارژ جدید ایجاد کن." }, { status: 410 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ message: "فرمت درخواست آپلود معتبر نیست." }, { status: 400 }); }
  const file = form.get("receipt");
  if (!(file instanceof File) || file.size < 12 || file.size > CARD_TRANSFER_MAX_RECEIPT_BYTES) {
    return NextResponse.json({ message: "فایل رسید باید تصویر یا PDF و حداکثر ۵ مگابایت باشد." }, { status: 400 });
  }
  const reference = form.get("reference");
  if (reference !== null && (typeof reference !== "string" || reference.trim().length > 100 || /[<>\u0000-\u001f]/.test(reference))) {
    return NextResponse.json({ message: "شماره پیگیری واردشده معتبر نیست." }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const contentType = validReceiptContent(bytes);
  if (!contentType) return NextResponse.json({ message: "فقط JPEG، PNG، WebP یا PDF معتبر پذیرفته می‌شود." }, { status: 400 });
  const hash = cardTransferReceiptHash(bytes);
  const duplicate = await prisma.cardTransferTopup.findFirst({ where: { receiptHash: hash }, select: { id: true } });
  if (duplicate) return NextResponse.json({ message: "این رسید برای درخواست دیگری ثبت شده است." }, { status: 409 });
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[contentType];
  const blob = await put(`financial/card-transfer/${id}/${crypto.randomUUID()}.${extension}`, bytes, {
    access: "private", contentType, ...requirePrivateBlobCommandOptions(),
  });
  try {
    const result = await prisma.cardTransferTopup.updateMany({
      where: { id, userId, status: "awaiting_receipt", expiresAt: { gt: new Date() }, receiptHash: null },
      data: {
        status: "pending_review", receiptBlobPath: blob.pathname, receiptHash: hash,
        receiptType: contentType, receiptSize: bytes.length,
        transferReference: typeof reference === "string" ? reference.trim() || null : null,
        submittedAt: new Date(),
      },
    });
    if (result.count !== 1) {
      return NextResponse.json({ message: "مهلت ارسال تمام شده یا رسید قبلاً ثبت شده است." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, status: "pending_review", message: current.payment.purpose === PaymentPurpose.campaign_support ? "رسید ثبت شد و در انتظار بررسی ادمین است. حمایت هنوز به همراهی اختصاص پیدا نکرده است." : "رسید ثبت شد و در انتظار بررسی ادمین است. هنوز مبلغی به کیف پول اضافه نشده است." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ message: "این فایل رسید قبلاً استفاده شده است." }, { status: 409 });
    }
    throw error;
  } finally {
    const persisted = await prisma.cardTransferTopup.findFirst({ where: { id, receiptBlobPath: blob.pathname }, select: { id: true } }).catch(() => null);
    if (!persisted) await del(blob.url, requirePrivateBlobCommandOptions()).catch(() => undefined);
  }
}
