import { NextResponse } from "next/server";
import { PaymentMethod, PaymentPurpose, PaymentStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { dbCreateSupportTicket } from "@/lib/data/support";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت ارسال شود." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت درخواست بازپرداخت وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-refund-request", identifier: userId, limit: 5, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const parsed = await readBoundedJsonObject(request, 2_000);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status });
  if (Object.keys(parsed.value).some((key) => key !== "orderCode")) {
    return NextResponse.json({ message: "ورودی درخواست بازپرداخت معتبر نیست." }, { status: 400 });
  }
  const orderCode = typeof parsed.value.orderCode === "string" ? parsed.value.orderCode.trim() : "";
  if (!/^RVJ-PAY-[A-Z0-9-]{10,100}$/.test(orderCode)) {
    return NextResponse.json({ message: "شناسه پرداخت معتبر نیست." }, { status: 400 });
  }
  const payment = await prisma.payment.findFirst({
    where: {
      orderCode, userId, purpose: PaymentPurpose.need_support,
      method: PaymentMethod.manual_card_to_card,
      mock: false, status: PaymentStatus.success, verifiedAt: { not: null },
      cardTransferTopup: { status: "approved" },
    },
    select: { id: true, amount: true, orderCode: true, need: { select: { title: true, slug: true } } },
  });
  if (!payment || !payment.need) {
    return NextResponse.json({ message: "پرداخت تأییدشده و متعلق به این حساب برای درخواست بازپرداخت پیدا نشد." }, { status: 404 });
  }
  const subject = `درخواست بازپرداخت حمایت نیاز - ${orderCode}`;
  const existing = await prisma.supportTicket.findFirst({
    where: { userId, category: "payments", subject },
    select: { id: true },
  });
  if (existing) return NextResponse.json({ ok: true, ticketId: existing.id, duplicate: true, message: "درخواست قبلی برای این پرداخت موجود است؛ وضعیت را در پشتیبانی دنبال کن." });

  const message = `درخواست بررسی بازپرداخت حمایت مالی از نیاز «${payment.need.title}» ثبت شده است.\nشناسه پرداخت: ${orderCode}\nمبلغ: ${payment.amount.toLocaleString("fa-IR")} تومان\nنشانی نیاز: /needs/${payment.need.slug}\nلطفاً شرایط، امکان و زمان‌بندی بازپرداخت وجه را بررسی و پاسخ دهید. این درخواست به معنی انجام خودکار بازپرداخت نیست.`;
  const ticket = await dbCreateSupportTicket(userId, { subject, message, category: "payments" });
  if (!ticket.ok) return NextResponse.json({ message: ticket.error }, { status: ticket.status });
  return NextResponse.json({ ok: true, ticketId: ticket.id, message: "درخواست بازپرداخت برای بررسی مالی ثبت شد. وجه هنوز بازگردانده نشده است." });
}
