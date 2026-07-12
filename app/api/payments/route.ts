import crypto from "crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { isValidIranIban, parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { CAMPAIGN_CURRENCY, canAcceptCampaignPayment, normalizePrivacyMode, normalizeRewardKind, rewardNeedsShipping } from "@/lib/campaign-finance";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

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

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as PaymentBody;
  const userId = await getSessionUserId();
  const limit = await consumeRateLimit({ namespace: "mock-payment", identifier: userId ?? getClientIp(request), limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const idempotencyKey = normalizeIdempotencyKey(request, body, userId);
  if (!idempotencyKey) {
    return NextResponse.json({ message: "شناسه یکتای پرداخت ارسال نشده است؛ صفحه را تازه کن و دوباره تلاش کن." }, { status: 400 });
  }

  const duplicate = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { orderCode: true, status: true } });
  if (duplicate) {
    return NextResponse.json({ ok: true, duplicate: true, orderCode: duplicate.orderCode, status: duplicate.status, redirectTo: receiptHref(duplicate.status, duplicate.orderCode) });
  }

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
    if (!userId) return NextResponse.json({ message: "برای همراهی مالی ابتدا وارد شو." }, { status: 401 });
    if (!campaign || (campaign.status !== ReviewStatus.approved && campaign.status !== ReviewStatus.published)) {
      return NextResponse.json({ message: "این همراهی برای پرداخت در دسترس نیست." }, { status: 404 });
    }
    const paymentAccess = canAcceptCampaignPayment({ lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: campaign.paymentEnabled, endAt: campaign.endAt });
    if (!paymentAccess.ok) return NextResponse.json({ message: paymentAccess.reason }, { status: 409 });
    const meta = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata)
      ? campaign.metadata as Record<string, unknown>
      : {};
    if (!isValidIranIban(meta.bankAccountIban)) {
      return NextResponse.json({ message: "اطلاعات تسویه این همراهی کامل نیست و پرداخت موقتاً غیرفعال است." }, { status: 409 });
    }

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
    const product = await prisma.product.findUnique({ where: { slug: clean(body.productSlug) }, select: { id: true, slug: true, title: true, creatorId: true } });
    productId = product?.id ?? null;
    if (product) { entityKind = "product"; entitySlug = product.slug; entityName = product.title; entityOwnerId = product.creatorId; }
  } else if (productId) {
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { slug: true, title: true, creatorId: true } });
    if (product) { entityKind = "product"; entitySlug = product.slug; entityName = product.title; entityOwnerId = product.creatorId; }
  }
  if (!entityKind && body.needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: clean(body.needSlug) }, select: { slug: true, title: true, authorUserId: true } });
    if (need) { entityKind = "need"; entitySlug = need.slug; entityName = need.title; entityOwnerId = need.authorUserId; }
  }
  if (amount <= 0) return NextResponse.json({ message: "مبلغ پرداخت معتبر نیست." }, { status: 400 });

  const payer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }) : null;
  const orderCode = `RVJ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const privacyMode = normalizePrivacyMode(body.privacyMode);
  const displayName = privacyMode === "display_name" ? clean(body.publicDisplayName, 80) : privacyMode === "public" ? clean(payer?.name, 80) : null;

  class CapacityError extends Error {}
  let payment: { id: string; orderCode: string; status: PaymentStatus };
  try {
    payment = await prisma.$transaction(async (tx) => {
      if (status === PaymentStatus.success && reward && reward.id !== "open-support") {
        const reserved = await tx.campaignReward.updateMany({
          where: {
            id: reward.id,
            active: true,
            ...(reward.capacity == null ? {} : { reservedCount: { lt: reward.capacity } }),
          },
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
          metadata: {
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

      if (campaignId && userId) {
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

      if (status === PaymentStatus.success && campaignId && entitySlug && userId) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "campaign", slug: entitySlug, type: "support" } },
          create: { userId, entityType: "campaign", slug: entitySlug, type: "support" },
          update: {},
        });
        const [sum, grouped] = await Promise.all([
          tx.payment.aggregate({ where: { campaignId, status: PaymentStatus.success }, _sum: { amount: true } }),
          tx.payment.groupBy({ where: { campaignId, status: PaymentStatus.success }, by: ["userId"], _count: { _all: true } }),
        ]);
        const guestCount = grouped.find((row) => row.userId === null)?._count._all ?? 0;
        await tx.campaign.update({
          where: { id: campaignId },
          data: { currentAmount: sum._sum.amount ?? 0, supporterCount: grouped.filter((row) => row.userId !== null).length + guestCount, fundStatus: campaign?.fundingModel === "all-or-nothing" ? "held" : "collecting" },
        });
        await tx.campaignSettlement.upsert({
          where: { campaignId },
          create: { campaignId, status: campaign?.fundingModel === "all-or-nothing" ? "held" : "collecting", grossAmount: sum._sum.amount ?? 0 },
          update: { status: campaign?.fundingModel === "all-or-nothing" ? "held" : "collecting", grossAmount: sum._sum.amount ?? 0 },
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
    if (code === "P2034") return NextResponse.json({ message: "پرداخت هم‌زمان دیگری ثبت شد؛ دوباره تلاش کن." }, { status: 409 });
    throw error;
  }

  if (status === PaymentStatus.success && userId && body.needSlug) {
    await prisma.entityInteraction.upsert({
      where: { userId_entityType_slug_type: { userId, entityType: "need", slug: clean(body.needSlug), type: "willing_to_pay" } },
      create: { userId, entityType: "need", slug: clean(body.needSlug), type: "willing_to_pay" },
      update: {},
    });
  }

  if (userId) await dbCreateNotification({ userId, type: status === PaymentStatus.success ? "payment_success" : "payment_failed", title: status === PaymentStatus.success ? "پرداخت موفق شد" : "پرداخت ناموفق بود", body: entityName ?? title, entityType: entityKind, entitySlug, targetHref: receiptHref(status, payment.orderCode) });
  if (entityOwnerId && entityOwnerId !== userId) await dbCreateNotification({ userId: entityOwnerId, type: status === PaymentStatus.success ? "payment_success" : "payment_failed", title: status === PaymentStatus.success ? "همراهی جدید ثبت شد" : "پرداخت ناموفق", body: entityName ?? title, entityType: entityKind, entitySlug, targetHref: entitySlug ? `/${entityKind === "campaign" ? "hamrahi" : `${entityKind}s`}/${encodeURIComponent(entitySlug)}` : receiptHref(status, payment.orderCode) });

  return NextResponse.json({ ok: true, orderCode: payment.orderCode, status: payment.status, redirectTo: receiptHref(payment.status, payment.orderCode) });
}
