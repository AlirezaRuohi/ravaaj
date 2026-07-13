import crypto from "crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { CAMPAIGN_CURRENCY, canAcceptCampaignPayment, normalizePrivacyMode, normalizeRewardKind, rewardNeedsShipping } from "@/lib/campaign-finance";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getAuthorizedPaymentGateway } from "@/lib/payments/gateways";

export const dynamic = "force-dynamic";

type PaymentBody = {
  decision?: string;
  amount?: number | string;
  amountLabel?: string;
  title?: string;
  orderReference?: string;
  idempotencyKey?: string;
  productId?: string;
  campaignId?: string;
  campaignSlug?: string;
  rewardId?: string;
  productSlug?: string;
  needSlug?: string;
  privacyMode?: string;
  hideAmount?: boolean;
  publicDisplayName?: string;
  recipientName?: string;
  recipientPhone?: string;
  shippingAddress?: string;
  postalCode?: string;
  gatewayKey?: string;
};

function clean(value: unknown, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function toNumber(value: unknown): number {
  const en = String(value ?? "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[^\d]/g, "");
  return Number(en) || 0;
}

function receiptHref(status: PaymentStatus, orderCode: string) {
  return `${status === PaymentStatus.success ? "/payment/success" : "/payment/failed"}?order=${encodeURIComponent(orderCode)}`;
}

function normalizeIdempotencyKey(request: Request, body: PaymentBody, userId: string | null) {
  const supplied = clean(request.headers.get("idempotency-key") || body.idempotencyKey, 120);
  if (!supplied) return null;
  return crypto.createHash("sha256").update(`${userId ?? "guest"}:${supplied}`).digest("hex");
}

function validIranPhone(value: string) {
  const normalized = value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
  return /^(?:98|0)?9\d{9}$/.test(normalized);
}

function isPublicReviewStatus(status: ReviewStatus) {
  return status === ReviewStatus.approved || status === ReviewStatus.published;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as PaymentBody;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای اجرای شبیه‌سازی پرداخت ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "demo-payment", identifier: `${userId}:${getClientIp(request)}`, limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const idempotencyKey = normalizeIdempotencyKey(request, body, userId);
  if (!idempotencyKey) {
    return NextResponse.json({ message: "شناسه یکتای پرداخت ارسال نشده است؛ صفحه را تازه کن و دوباره تلاش کن." }, { status: 400 });
  }

  const duplicate = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { orderCode: true, status: true } });
  if (duplicate) {
    return NextResponse.json({ ok: true, duplicate: true, orderCode: duplicate.orderCode, status: duplicate.status, redirectTo: receiptHref(duplicate.status, duplicate.orderCode) });
  }
  const gateway = await getAuthorizedPaymentGateway(clean(body.gatewayKey, 40), userId);
  if (!gateway) return NextResponse.json({ message: "درگاه انتخاب‌شده برای حساب شما فعال نیست." }, { status: 403 });

  const status = body.decision === "success" ? PaymentStatus.success : PaymentStatus.failed;
  let amount = typeof body.amount === "number" ? body.amount : toNumber(body.amountLabel ?? body.amount);
  let title = clean(body.title) || "پرداخت سفارش رواج";
  let productId = clean(body.productId) || null;
  let campaignId = clean(body.campaignId) || null;
  let entityKind: "product" | "campaign" | "need" | null = null;
  let entitySlug: string | null = null;
  let entityName: string | null = null;
  let entityOwnerId: string | null = null;
  let reward: {
    id: string;
    legacyId?: string | null;
    title: string;
    description?: string | null;
    amount: number;
    capacity: number | null;
    reservedCount: number;
    kind: string;
    deliveryEstimate?: string | null;
    requiresShipping: boolean;
    addressRequired: boolean;
  } | null = null;

  const campaign = body.campaignSlug || campaignId
    ? await prisma.campaign.findFirst({
        where: body.campaignSlug ? { slug: clean(body.campaignSlug) } : { id: campaignId! },
        include: { rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
      })
    : null;

  if (body.campaignSlug || campaignId) {
    if (!campaign || (campaign.status !== ReviewStatus.approved && campaign.status !== ReviewStatus.published)) {
      return NextResponse.json({ message: "این همراهی برای پرداخت در دسترس نیست." }, { status: 404 });
    }
    const paymentAccess = canAcceptCampaignPayment({ lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: campaign.paymentEnabled, endAt: campaign.endAt });
    if (!paymentAccess.ok) return NextResponse.json({ message: paymentAccess.reason }, { status: 409 });
    const meta = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata)
      ? campaign.metadata as Record<string, unknown>
      : {};

    const minPledge = parseCampaignAmount(meta.minPledge);
    const rewardKey = clean(body.rewardId);
    if (rewardKey === "open-support") {
      reward = { id: "open-support", legacyId: "open-support", title: "همراهی پایه", description: null, amount: minPledge, capacity: null, reservedCount: 0, kind: "donation", deliveryEstimate: null, requiresShipping: false, addressRequired: false };
    } else {
      const selected = campaign.rewardTiers.find((item) => item.id === rewardKey || item.legacyId === rewardKey);
      if (selected) reward = selected;
    }
    if (!reward || reward.amount <= 0) return NextResponse.json({ message: "سطح همراهی انتخاب‌شده معتبر نیست." }, { status: 400 });

    const kind = normalizeRewardKind(reward.kind);
    const needsShipping = reward.requiresShipping || rewardNeedsShipping(kind);
    if (needsShipping) {
      if (clean(body.recipientName, 120).length < 3) return NextResponse.json({ message: "نام گیرنده را کامل وارد کن." }, { status: 400 });
      if (!validIranPhone(clean(body.recipientPhone, 30))) return NextResponse.json({ message: "شماره همراه گیرنده معتبر نیست." }, { status: 400 });
      if (reward.addressRequired && clean(body.shippingAddress, 800).length < 10) return NextResponse.json({ message: "نشانی تحویل را کامل وارد کن." }, { status: 400 });
    }

    campaignId = campaign.id;
    amount = reward.amount;
    title = `همراهی ${campaign.title} — ${reward.title}`;
    entityKind = "campaign";
    entitySlug = campaign.slug;
    entityName = campaign.title;
    entityOwnerId = campaign.creatorId;
  }

  if (!productId && body.productSlug) {
    const product = await prisma.product.findUnique({ where: { slug: clean(body.productSlug) }, select: { id: true, slug: true, title: true, creatorId: true, priceAmount: true, priceType: true, status: true } });
    if (!product || !isPublicReviewStatus(product.status)) return NextResponse.json({ message: "محصول قابل پرداخت پیدا نشد." }, { status: 404 });
    productId = product?.id ?? null;
    if (product) {
      if (!product.priceAmount || product.priceAmount <= 0 || product.priceType === "free") return NextResponse.json({ message: "این محصول پرداخت داخلیِ مبلغ‌دار ندارد." }, { status: 409 });
      amount = product.priceAmount;
      entityKind = "product"; entitySlug = product.slug; entityName = product.title; entityOwnerId = product.creatorId;
    }
  } else if (productId) {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true, title: true, creatorId: true, priceAmount: true, priceType: true, status: true } });
    if (!product || !isPublicReviewStatus(product.status)) return NextResponse.json({ message: "محصول قابل پرداخت پیدا نشد." }, { status: 404 });
    if (product) {
      if (!product.priceAmount || product.priceAmount <= 0 || product.priceType === "free") return NextResponse.json({ message: "این محصول پرداخت داخلیِ مبلغ‌دار ندارد." }, { status: 409 });
      amount = product.priceAmount;
      entityKind = "product"; entitySlug = product.slug; entityName = product.title; entityOwnerId = product.creatorId;
    }
  }
  if (!entityKind && body.needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: clean(body.needSlug) }, select: { slug: true, title: true, authorUserId: true, status: true, metadata: true } });
    const needMeta = need?.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata) ? need.metadata as Record<string, unknown> : {};
    if (!need || !isPublicReviewStatus(need.status) || needMeta.allowPublic === false) return NextResponse.json({ message: "نیاز قابل پرداخت پیدا نشد." }, { status: 404 });
    entityKind = "need"; entitySlug = need.slug; entityName = need.title; entityOwnerId = need.authorUserId;
  }
  if (!entityKind || !entitySlug) return NextResponse.json({ message: "پرداخت باید از یک محصول، نیاز یا همراهی معتبر آغاز شود." }, { status: 400 });
  if (amount < 10_000 || amount > 1_000_000_000) return NextResponse.json({ message: "مبلغ پرداخت باید بین ۱۰ هزار تا یک میلیارد تومان باشد." }, { status: 400 });

  const payer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }) : null;
  const orderCode = `RVJ-DEMO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
  const privacyMode = normalizePrivacyMode(body.privacyMode);
  const displayName = privacyMode === "display_name" ? clean(body.publicDisplayName, 80) : privacyMode === "public" ? clean(payer?.name, 80) : null;

  class CapacityError extends Error {}
  let payment: { id: string; orderCode: string; status: PaymentStatus };
  try {
    payment = await prisma.$transaction(async (tx) => {
      if (status === PaymentStatus.success && reward && reward.id !== "open-support") {
        const reserved = await tx.campaignReward.updateMany({
          where: { id: reward.id, active: true, ...(reward.capacity == null ? {} : { reservedCount: { lt: reward.capacity } }) },
          data: { reservedCount: { increment: 1 } },
        });
        if (reserved.count !== 1) throw new CapacityError();
      }

      const created = await tx.payment.create({
        data: {
          orderCode,
          idempotencyKey,
          title,
          amount,
          currency: CAMPAIGN_CURRENCY,
          status,
          method: PaymentMethod.mock_gateway,
          mock: true,
          gatewayRef: `MOCK-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
          userId: userId ?? null,
          productId,
          campaignId,
          gatewayId: gateway.id,
          metadata: {
            demoOnly: true,
            paymentMode: "demo",
            affectsTestData: true,
            gatewayKey: gateway.key,
            gatewayName: gateway.displayName,
            gatewayProvider: gateway.provider,
            orderReference: clean(body.orderReference) || null,
            payerName: payer?.name ?? null,
            payerPhone: payer?.phone ?? null,
            entityKind,
            entitySlug,
            entityName,
            rewardId: reward?.id ?? null,
            rewardTitle: reward?.title ?? null,
          },
          verifiedAt: status === PaymentStatus.success ? new Date() : null,
          failedAt: status === PaymentStatus.failed ? new Date() : null,
        },
        select: { id: true, orderCode: true, status: true },
      });

      if (campaignId) {
        await tx.campaignOrder.create({
          data: {
            campaignId,
            paymentId: created.id,
            userId,
            rewardId: reward?.id === "open-support" ? null : reward?.id,
            rewardLegacyId: reward?.legacyId ?? (reward?.id === "open-support" ? "open-support" : null),
            rewardTitle: reward?.title ?? null,
            rewardDescription: reward?.description ?? null,
            rewardKind: reward?.kind ?? null,
            rewardAmount: reward?.amount ?? amount,
            rewardDeliveryEstimate: reward?.deliveryEstimate ?? null,
            rewardRequiresShipping: reward ? (reward.requiresShipping || rewardNeedsShipping(normalizeRewardKind(reward.kind))) : false,
            rewardAddressRequired: reward?.addressRequired ?? false,
            rewardCapacity: reward?.capacity ?? null,
            amount,
            fulfillmentStatus: status === PaymentStatus.success ? "pending_preparation" : "canceled",
            privacyMode,
            hideAmount: Boolean(body.hideAmount),
            publicDisplayName: displayName,
            recipientName: clean(body.recipientName, 120) || null,
            recipientPhone: clean(body.recipientPhone, 30) || null,
            shippingAddress: clean(body.shippingAddress, 800) || null,
            postalCode: clean(body.postalCode, 20) || null,
          },
        });
      }

      if (status === PaymentStatus.success && campaignId && entitySlug) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "campaign", slug: entitySlug, type: "support" } },
          create: { userId, entityType: "campaign", slug: entitySlug, type: "support" },
          update: {},
        });
        const [sum, grouped] = await Promise.all([
          tx.payment.aggregate({ where: { campaignId, status: PaymentStatus.success }, _sum: { amount: true } }),
          tx.payment.groupBy({ where: { campaignId, status: PaymentStatus.success }, by: ["userId"], _count: { _all: true } }),
        ]);
        const gross = sum._sum.amount ?? 0;
        const guestCount = grouped.find((row) => row.userId === null)?._count._all ?? 0;
        const fee = Math.round((gross * Math.max(0, campaign?.feePercent ?? 0)) / 100);
        const settlementStatus = campaign?.fundingModel === "all-or-nothing" ? "held" : "collecting";
        await tx.campaign.update({
          where: { id: campaignId },
          data: { currentAmount: gross, supporterCount: grouped.filter((row) => row.userId !== null).length + guestCount, fundStatus: settlementStatus },
        });
        await tx.campaignSettlement.upsert({
          where: { campaignId },
          create: { campaignId, status: settlementStatus, grossAmount: gross, feeAmount: fee, netAmount: gross - fee, metadata: { demo: true } },
          update: { status: settlementStatus, grossAmount: gross, feeAmount: fee, netAmount: gross - fee, metadata: { demo: true } },
        });
      }

      if (status === PaymentStatus.success && entityKind === "need" && entitySlug) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "need", slug: entitySlug, type: "willing_to_pay" } },
          create: { userId, entityType: "need", slug: entitySlug, type: "willing_to_pay" },
          update: {},
        });
        const [sum, willingToPayCount] = await Promise.all([
          tx.payment.aggregate({ where: { status: PaymentStatus.success, AND: [{ metadata: { path: ["entityKind"], equals: "need" } }, { metadata: { path: ["entitySlug"], equals: entitySlug } }] }, _sum: { amount: true } }),
          tx.entityInteraction.count({ where: { entityType: "need", slug: entitySlug, type: "willing_to_pay" } }),
        ]);
        await tx.need.update({ where: { slug: entitySlug }, data: { collectedAmount: sum._sum.amount ?? 0, willingToPayCount } });
      }
      if (status === PaymentStatus.success && entityKind === "product" && entitySlug) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "product", slug: entitySlug, type: "support" } },
          create: { userId, entityType: "product", slug: entitySlug, type: "support" },
          update: {},
        });
      }
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof CapacityError) return NextResponse.json({ message: "ظرفیت این هدیه تکمیل شده است؛ سطح دیگری را انتخاب کن." }, { status: 409 });
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") {
      const existing = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { orderCode: true, status: true } });
      if (existing) return NextResponse.json({ ok: true, duplicate: true, orderCode: existing.orderCode, status: existing.status, redirectTo: receiptHref(existing.status, existing.orderCode) });
    }
    if (code === "P2034") return NextResponse.json({ message: "ثبت هم‌زمان دیگری انجام شد؛ دوباره تلاش کن." }, { status: 409 });
    throw error;
  }

  const notificationTasks = [dbCreateNotification({
    userId,
    type: "payment_demo",
    title: status === PaymentStatus.success ? "شبیه‌سازی پرداخت تکمیل شد" : "شبیه‌سازی پرداخت ناموفق بود",
    body: `${entityName ?? title} — این رویداد تراکنش مالی واقعی نیست.`,
    entityType: entityKind,
    entitySlug,
    targetHref: receiptHref(status, payment.orderCode),
  })];
  if (status === PaymentStatus.success && entityOwnerId && entityOwnerId !== userId) {
    notificationTasks.push(dbCreateNotification({
      userId: entityOwnerId,
      type: "payment_demo",
      title: "همراهی آزمایشی جدید ثبت شد",
      body: `${entityName ?? title} — داده‌های آزمایشی به‌روزرسانی شد.`,
      entityType: entityKind,
      entitySlug,
      targetHref: entitySlug ? `/${entityKind === "campaign" ? "hamrahi" : `${entityKind}s`}/${encodeURIComponent(entitySlug)}` : receiptHref(status, payment.orderCode),
    }));
  }
  // شکست اعلان نباید نتیجه پرداخت ثبت‌شده و قابل تکرار را به خطای ۵۰۰ تبدیل کند.
  await Promise.allSettled(notificationTasks);

  return NextResponse.json({ ok: true, demo: true, orderCode: payment.orderCode, status: payment.status, redirectTo: receiptHref(payment.status, payment.orderCode) });
}
