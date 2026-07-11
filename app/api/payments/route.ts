import { NextResponse } from "next/server";
import crypto from "crypto";
import { PaymentMethod, PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { isValidIranIban, normalizeCampaignDuration, parseCampaignAmount } from "@/lib/campaign-taxonomy";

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
    rewardId?: string;
    productSlug?: string;
    needSlug?: string;
  };

  const status: PaymentStatus = body.decision === "success" ? PaymentStatus.success : PaymentStatus.failed;
  let amount = typeof body.amount === "number" ? body.amount : toNumber(body.amountLabel ?? body.amount);
  let trustedTitle = body.title || "پرداخت سفارش رواج";
  let verifiedReward: { id: string; title: string; amount: number; limit: number } | null = null;
  const userId = await getSessionUserId();

  // نام و موبایلِ پرداخت‌کننده برای نمایش در رسید
  const payer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }) : null;

  // resolve slugs → ids so پرداخت به کمپین/محصول مرتبط شود + نام موجودیت برای رسید/بازگشت
  let campaignId = body.campaignId || null;
  let resolvedCampaign: { id: string; slug: string; title: string; creatorId: string | null; status: ReviewStatus; paymentEnabled: boolean; metadata: unknown; rewards: unknown; publishedAt: Date | null; createdAt: Date } | null = null;
  let entityKind: "product" | "campaign" | "need" | null = null;
  let entitySlug: string | null = null;
  let entityName: string | null = null;
  let entityOwnerId: string | null = null;
  if (!campaignId && body.campaignSlug) {
    const c = await prisma.campaign.findUnique({
      where: { slug: body.campaignSlug },
      select: { id: true, slug: true, title: true, creatorId: true, status: true, paymentEnabled: true, metadata: true, rewards: true, publishedAt: true, createdAt: true },
    });
    resolvedCampaign = c;
    campaignId = c?.id ?? null;
    if (c) { entityKind = "campaign"; entitySlug = c.slug; entityName = c.title; entityOwnerId = c.creatorId; }
  } else if (body.campaignId) {
    const c = await prisma.campaign.findUnique({
      where: { id: body.campaignId },
      select: { id: true, slug: true, title: true, creatorId: true, status: true, paymentEnabled: true, metadata: true, rewards: true, publishedAt: true, createdAt: true },
    });
    resolvedCampaign = c;
    if (c) { entityKind = "campaign"; entitySlug = c.slug; entityName = c.title; entityOwnerId = c.creatorId; }
  }

  if (body.campaignSlug || body.campaignId) {
    if (!userId) return NextResponse.json({ message: "برای همراهی مالی ابتدا وارد شو." }, { status: 401 });
    if (
      !resolvedCampaign ||
      (resolvedCampaign.status !== ReviewStatus.approved &&
        resolvedCampaign.status !== ReviewStatus.published)
    ) {
      return NextResponse.json({ message: "این همراهی برای پرداخت در دسترس نیست." }, { status: 404 });
    }
    if (!resolvedCampaign.paymentEnabled) {
      return NextResponse.json({ message: "پرداخت این همراهی هنوز فعال نشده است." }, { status: 409 });
    }
    const meta = (resolvedCampaign.metadata && typeof resolvedCampaign.metadata === "object" && !Array.isArray(resolvedCampaign.metadata))
      ? resolvedCampaign.metadata as Record<string, unknown>
      : {};
    const minPledge = parseCampaignAmount(meta.minPledge);
    if (!isValidIranIban(meta.bankAccountIban)) {
      return NextResponse.json({ message: "اطلاعات تسویه این همراهی کامل نیست و پرداخت موقتاً غیرفعال است." }, { status: 409 });
    }
    const rewards = (Array.isArray(resolvedCampaign.rewards) ? resolvedCampaign.rewards : [])
      .map((raw, index) => {
        if (!raw || typeof raw !== "object") return null;
        const reward = raw as Record<string, unknown>;
        const rewardAmount = parseCampaignAmount(reward.minAmount ?? reward.amount ?? reward.price);
        const rewardTitle = String(reward.title ?? "").trim();
        if (!rewardTitle || rewardAmount <= 0) return null;
        return {
          id: String(reward.id ?? `reward-${index + 1}`),
          title: rewardTitle,
          amount: rewardAmount,
          limit: parseCampaignAmount(reward.limit),
        };
      })
      .filter((reward): reward is { id: string; title: string; amount: number; limit: number } => Boolean(reward));
    const requestedRewardId = String(body.rewardId ?? "");
    if (requestedRewardId === "open-support" && minPledge > 0) {
      verifiedReward = { id: "open-support", title: "همراهی پایه", amount: minPledge, limit: 0 };
    } else {
      verifiedReward = rewards.find((reward) => reward.id === requestedRewardId) ?? null;
    }
    if (!verifiedReward) return NextResponse.json({ message: "سطح همراهی انتخاب‌شده معتبر نیست." }, { status: 400 });
    amount = verifiedReward.amount;
    trustedTitle = `همراهی ${resolvedCampaign.title} — ${verifiedReward.title}`;
    const durationDays = normalizeCampaignDuration(meta.durationDays ?? 30);
    const campaignStart = resolvedCampaign.publishedAt ?? resolvedCampaign.createdAt;
    const campaignEndsAt = new Date(campaignStart.getTime() + durationDays * 86_400_000);
    if (campaignEndsAt.getTime() < Date.now()) {
      return NextResponse.json({ message: "زمان این همراهی به پایان رسیده است." }, { status: 409 });
    }
    if (amount <= 0 || (minPledge > 0 && amount < minPledge)) {
      return NextResponse.json({ message: minPledge > 0 ? `حداقل مبلغ همراهی ${minPledge.toLocaleString("fa-IR")} تومان است.` : "مبلغ پرداخت معتبر نیست." }, { status: 400 });
    }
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

  const paymentData = {
    orderCode,
    title: trustedTitle,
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
      rewardId: verifiedReward?.id ?? null,
      rewardTitle: verifiedReward?.title ?? null,
    },
    verifiedAt: status === PaymentStatus.success ? new Date() : null,
    failedAt: status === PaymentStatus.failed ? new Date() : null,
  } satisfies Prisma.PaymentUncheckedCreateInput;

  class RewardCapacityError extends Error {}
  const createPayment = async () => prisma.$transaction(async (tx) => {
    if (status === PaymentStatus.success && campaignId && verifiedReward && verifiedReward.limit > 0) {
      const successfulPayments = await tx.payment.findMany({
        where: { campaignId, status: PaymentStatus.success },
        select: { metadata: true },
      });
      const reservedCount = successfulPayments.reduce((count, item) => {
        const paymentMeta = item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata)
          ? item.metadata as Record<string, unknown>
          : {};
        return String(paymentMeta.rewardId ?? "") === verifiedReward.id ? count + 1 : count;
      }, 0);
      if (reservedCount >= verifiedReward.limit) throw new RewardCapacityError();
    }
    return tx.payment.create({ data: paymentData });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  let payment: Awaited<ReturnType<typeof createPayment>>;
  try {
    payment = await createPayment();
  } catch (error) {
    if (error instanceof RewardCapacityError) {
      return NextResponse.json({ message: "ظرفیت این سطح همراهی تکمیل شده است؛ یک سطح دیگر را انتخاب کن." }, { status: 409 });
    }
    const prismaCode = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (prismaCode === "P2034") {
      return NextResponse.json({ message: "هم‌زمان پرداخت دیگری ثبت شد؛ لطفاً دوباره تلاش کن." }, { status: 409 });
    }
    throw error;
  }

  // پرداخت موفقِ همراهی → ثبت حمایت کاربر روی کمپین (در داشبورد «حمایت‌های من» دیده می‌شود)
  // و افزایش پیشرفت مالی/تعداد همراهان کمپین
  if (status === PaymentStatus.success && userId && campaignId && entitySlug) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.entityInteraction.findUnique({
        where: { userId_entityType_slug_type: { userId, entityType: "campaign", slug: entitySlug!, type: "support" } },
      });
      if (!existing) {
        await tx.entityInteraction.create({ data: { userId, entityType: "campaign", slug: entitySlug!, type: "support" } });
      }
      const payments = await tx.payment.findMany({
        where: { campaignId, status: PaymentStatus.success },
        select: { amount: true, userId: true },
      });
      const uniqueUsers = new Set<string>();
      let guests = 0;
      let collected = 0;
      for (const item of payments) {
        collected += item.amount;
        if (item.userId) uniqueUsers.add(item.userId); else guests += 1;
      }
      await tx.campaign.update({ where: { id: campaignId }, data: { currentAmount: collected, supporterCount: uniqueUsers.size + guests } });
    }).catch(() => {});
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
