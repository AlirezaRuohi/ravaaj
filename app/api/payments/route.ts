import { NextResponse } from "next/server";
import crypto from "crypto";
import { PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";

function toNumber(value: unknown): number {
  const en = String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^\d]/g, "");
  return Number(en) || 0;
}

function toFaDigits(value: string | number) {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function formatToman(amount: number) {
  return `${toFaDigits(amount.toLocaleString("en-US"))} تومان`;
}

const ENTITY_PREFIX: Record<"product" | "campaign" | "need", string> = {
  product: "/products/",
  campaign: "/hamrahi/",
  need: "/needs/",
};

const ENTITY_LABEL: Record<"product" | "campaign" | "need", string> = {
  product: "محصول",
  campaign: "همراهی",
  need: "نیاز",
};

function entityHref(kind: "product" | "campaign" | "need" | null, slug: string | null) {
  return kind && slug ? `${ENTITY_PREFIX[kind]}${encodeURIComponent(slug)}` : null;
}

function paymentReceiptHref(status: PaymentStatus, orderCode: string) {
  const page = status === PaymentStatus.success ? "/payment/success" : "/payment/failed";
  return `${page}?order=${encodeURIComponent(orderCode)}`;
}

// Mock gateway: a single POST records a real, final Payment row (success or
// failed) — no real PSP yet. Visible afterwards in /admin/payments.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    decision?: string;
    amount?: number | string;
    amountLabel?: string;
    title?: string;
    orderReference?: string;
    productId?: string;
    campaignId?: string;
    campaignSlug?: string;
    productSlug?: string;
    needSlug?: string;
  };

  const status: PaymentStatus = body.decision === "success" ? PaymentStatus.success : PaymentStatus.failed;
  const amount = typeof body.amount === "number" ? body.amount : toNumber(body.amountLabel ?? body.amount);
  const userId = await getSessionUserId();

  // نام و موبایلِ پرداخت‌کننده برای نمایش در رسید
  const payer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }) : null;

  // resolve slugs → ids so پرداخت به کمپین/محصول مرتبط شود + نام موجودیت برای رسید/بازگشت
  let campaignId = body.campaignId || null;
  let entityKind: "product" | "campaign" | "need" | null = null;
  let entitySlug: string | null = null;
  let entityName: string | null = null;
  let entityOwnerId: string | null = null;
  if (!campaignId && body.campaignSlug) {
    const c = await prisma.campaign.findUnique({ where: { slug: body.campaignSlug }, select: { id: true, title: true, creatorId: true } });
    campaignId = c?.id ?? null;
    if (c) { entityKind = "campaign"; entitySlug = body.campaignSlug; entityName = c.title; entityOwnerId = c.creatorId; }
  } else if (body.campaignId) {
    const c = await prisma.campaign.findUnique({ where: { id: body.campaignId }, select: { slug: true, title: true, creatorId: true } });
    if (c) { entityKind = "campaign"; entitySlug = c.slug; entityName = c.title; entityOwnerId = c.creatorId; }
  }
  let productId = body.productId || null;
  if (!productId && body.productSlug) {
    const p = await prisma.product.findUnique({ where: { slug: body.productSlug }, select: { id: true, title: true, creatorId: true } });
    productId = p?.id ?? null;
    if (p) { entityKind = "product"; entitySlug = body.productSlug; entityName = p.title; entityOwnerId = p.creatorId; }
  } else if (body.productId) {
    const p = await prisma.product.findUnique({ where: { id: body.productId }, select: { slug: true, title: true, creatorId: true } });
    if (p) { entityKind = "product"; entitySlug = p.slug; entityName = p.title; entityOwnerId = p.creatorId; }
  }
  if (!entityKind && body.needSlug) {
    const n = await prisma.need.findUnique({ where: { slug: body.needSlug }, select: { title: true, authorUserId: true } });
    if (n) { entityKind = "need"; entitySlug = body.needSlug; entityName = n.title; entityOwnerId = n.authorUserId; }
  }

  const orderCode = `RVJ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

  const payment = await prisma.payment.create({
    data: {
      orderCode,
      title: body.title || "پرداخت سفارش رواج",
      amount,
      status,
      method: PaymentMethod.mock_gateway,
      mock: true,
      gatewayRef: `MOCK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      userId: userId ?? null,
      productId,
      campaignId,
      metadata: {
        orderReference: body.orderReference ?? null,
        amountLabel: body.amountLabel ?? null,
        payerName: payer?.name ?? null,
        payerPhone: payer?.phone ?? null,
        entityKind,
        entitySlug,
        entityName,
      },
      verifiedAt: status === PaymentStatus.success ? new Date() : null,
      failedAt: status === PaymentStatus.failed ? new Date() : null,
    },
  });

  // پرداخت موفقِ همراهی → ثبت حمایت کاربر روی کمپین (در داشبورد «حمایت‌های من» دیده می‌شود)
  // و افزایش پیشرفت مالی/تعداد همراهان کمپین
  if (status === PaymentStatus.success && userId && body.campaignSlug) {
    const existing = await prisma.entityInteraction.findFirst({
      where: { userId, entityType: "campaign", slug: body.campaignSlug, type: "support" },
    });
    const isNewSupporter = !existing;
    if (isNewSupporter) {
      await prisma.entityInteraction.create({ data: { userId, entityType: "campaign", slug: body.campaignSlug, type: "support" } });
    }
    if (campaignId) {
      // پول همیشه به مبلغ جمع‌آوری‌شده اضافه می‌شود؛ شمار همراه فقط برای همراهِ جدید
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { currentAmount: { increment: amount }, ...(isNewSupporter ? { supporterCount: { increment: 1 } } : {}) },
      }).catch(() => {});
    }
  }

  // پرداخت موفقِ نیاز: «حمایت» و «تمایل به پرداخت» دو سیگنال مستقل‌اند.
  // اگر کاربر قبلاً حمایت کرده باشد، اولین پرداخت او همچنان willingToPayCount را افزایش می‌دهد.
  if (status === PaymentStatus.success && userId && body.needSlug) {
    await prisma.$transaction(async (tx) => {
      const supportKey = { userId, entityType: "need", slug: body.needSlug!, type: "support" };
      const willingKey = { userId, entityType: "need", slug: body.needSlug!, type: "willing_to_pay" };
      const [support, willing] = await Promise.all([
        tx.entityInteraction.findUnique({ where: { userId_entityType_slug_type: supportKey } }),
        tx.entityInteraction.findUnique({ where: { userId_entityType_slug_type: willingKey } }),
      ]);
      if (!support) await tx.entityInteraction.create({ data: supportKey });
      if (!willing) await tx.entityInteraction.create({ data: willingKey });
      const [supportCount, willingCount] = await Promise.all([
        tx.entityInteraction.count({ where: { entityType: "need", slug: body.needSlug!, type: "support" } }),
        tx.entityInteraction.count({ where: { entityType: "need", slug: body.needSlug!, type: "willing_to_pay" } }),
      ]);
      await tx.need.updateMany({
        where: { slug: body.needSlug! },
        data: { collectedAmount: { increment: amount }, wantsCount: supportCount, willingToPayCount: willingCount },
      });
    }).catch(() => {});
  }

  const isSuccess = status === PaymentStatus.success;
  const paymentTitle = isSuccess ? "پرداخت موفق شد" : "پرداخت ناموفق بود";
  const paymentType = isSuccess ? "payment_success" : "payment_failed";
  const receiptHref = paymentReceiptHref(status, payment.orderCode);
  const linkedEntityHref = entityHref(entityKind, entitySlug);

  if (userId) {
    await dbCreateNotification({
      userId,
      type: paymentType,
      title: paymentTitle,
      body: entityName ?? formatToman(amount),
      entityType: entityKind,
      entitySlug,
      targetHref: receiptHref,
    });
  }

  if (entityOwnerId && entityOwnerId !== userId) {
    const label = entityKind ? ENTITY_LABEL[entityKind] : "مورد";
    await dbCreateNotification({
      userId: entityOwnerId,
      type: paymentType,
      title: `${isSuccess ? "پرداخت موفق" : "پرداخت ناموفق"} برای ${label}`,
      body: entityName ?? formatToman(amount),
      entityType: entityKind,
      entitySlug,
      targetHref: linkedEntityHref ?? receiptHref,
    });
  }

  return NextResponse.json({
    ok: true,
    orderCode: payment.orderCode,
    status: payment.status,
    redirectTo:
      status === PaymentStatus.success
        ? `/payment/success?order=${encodeURIComponent(payment.orderCode)}`
        : `/payment/failed?order=${encodeURIComponent(payment.orderCode)}`,
  });
}
