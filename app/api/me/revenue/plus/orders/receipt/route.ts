import { NextResponse } from "next/server";
import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { saveMediaUpload } from "@/lib/admin/media-management";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدأ درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limiter = await consumeRateLimit({ namespace: "plus-addon-receipt", identifier: userId + ":" + getClientIp(request), limit: 20, windowSeconds: 3600 });
  if (!limiter.allowed) return rateLimitResponse(limiter.retryAfter);
  const form = await request.formData().catch(() => null);
  const orderId = String(form?.get("orderId") ?? "").trim();
  const file = form?.get("receipt");
  if (!orderId || !(file instanceof File) || file.size < 1 || file.size > 6 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return json({ ok: false, message: "رسید باید تصویر JPG، PNG یا WebP با حجم کمتر از ۶ مگابایت باشد." }, 400);
  const order = await prisma.payment.findFirst({
    where: { id: orderId, userId, purpose: PaymentPurpose.plus_addon_purchase, method: PaymentMethod.manual_card_to_card, status: PaymentStatus.created },
    select: { id: true, metadata: true, orderCode: true },
  });
  if (!order) return json({ ok: false, message: "سفارش معتبری در انتظار رسید وجود ندارد." }, 409);
  const metadata = order.metadata && typeof order.metadata === "object" && !Array.isArray(order.metadata)
    ? order.metadata as Prisma.JsonObject : {};
  const original = metadata.plusAddon;
  if (!original || typeof original !== "object" || Array.isArray(original)) return json({ ok: false, message: "اطلاعات خدمت معتبر نیست." }, 409);
  try {
    const upload = await saveMediaUpload(file, {
      kind: "image", usage: "evidence", entityType: "user", entityId: "self",
      title: "رسید سفارش " + order.orderCode,
    }, { userId, uploadedByType: "user", ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined });
    if (!upload.ok) return json({ ok: false, message: upload.error || "ذخیره رسید ناموفق بود." }, upload.status || 500);
    const mediaId = String(upload.data.id ?? "");
    if (!mediaId) return json({ ok: false, message: "شناسه رسانه دریافت نشد." }, 500);
    const updated = await prisma.payment.updateMany({
      where: { id: order.id, userId, status: PaymentStatus.created },
      data: { status: PaymentStatus.pending_gateway, metadata: {
        ...metadata, plusAddon: { ...(original as Record<string, unknown>),
          receiptMediaId: mediaId, receiptStatus: "pending_review", receiptSubmittedAt: new Date().toISOString(),
        },
      } },
    });
    if (updated.count !== 1) return json({ ok: false, message: "این سفارش قبلاً به بررسی ارسال شده است." }, 409);
    return json({ ok: true, receiptStatus: "pending_review", paymentStatus: "pending_gateway", orderCode: order.orderCode });
  } catch (error) {
    console.error("[plus-addon-receipt]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "ذخیره رسید انجام نشد. دوباره تلاش کن." }, 503);
  }
}
