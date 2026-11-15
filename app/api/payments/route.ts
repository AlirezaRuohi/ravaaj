import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
import { normalizeCardNumber, CARD_TRANSFER_WINDOW_MS } from "@/lib/payments/card-transfer";
import { BillingCycle, PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, PromotionStatus, ReviewStatus, SubscriptionStatus, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { CAMPAIGN_PAYMENT_MAX, CAMPAIGN_PAYMENT_MIN } from "@/lib/campaign-rules";
import { IRAN_PROVINCES, citiesForProvince, formatIranLocation, parseIranLocation } from "@/lib/iran-locations";
import { CAMPAIGN_CURRENCY, canAcceptCampaignPayment, normalizePrivacyMode } from "@/lib/campaign-finance";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { campaignGatewayCanProcess, campaignWalletCanProcess, getAuthorizedPaymentGateway } from "@/lib/payments/gateways";
import { reconcileCampaignFinancials, reconcileNeedFinancials } from "@/lib/payments/reconciliation";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import { getWalletSnapshot, reserveWalletForPayment, WalletGatewayRequiredError, WalletBalanceChangedError } from "@/lib/wallet/service";
import { finalizePaymentAttempt } from "@/lib/payments/payment-lifecycle";
import { callbackPayloadHash, claimGatewayCallback, deviceFingerprintFromRequest, markGatewayCallbackProcessed } from "@/lib/payments/gateway-callback";
import { verifyWalletTopupAttemptToken } from "@/lib/payments/topup-attempt";
import { planWalletPayment } from "@/lib/wallet/allocation";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { addBillingPeriod, isRawagPlusSaleAllowed, RAWAG_PLAN_DISPLAY_NAMES, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";
import { persistPaymentLifecycleNotification, persistPlusStartedNotification } from "@/lib/notifications/phase4-events";

export const dynamic = "force-dynamic";


type PaymentBody = {
  decision?: string;
  purpose?: string;
  useWallet?: boolean;
  amount?: number | string;
  amountLabel?: string;
  title?: string;
  orderReference?: string;
  idempotencyKey?: string;
  attemptToken?: string;
  campaignId?: string;
  campaignSlug?: string;
  rewardId?: string;
  needSlug?: string;
  promotionOrderId?: string;
  planKey?: string;
  billingCycle?: string;
  insightSlug?: string;
  workspaceId?: string;
  privacyMode?: string;
  hideAmount?: boolean;
  publicDisplayName?: string;
  recipientName?: string;
  recipientPhone?: string;
  shippingProvince?: string;
  shippingCity?: string;
  shippingAddress?: string;
  postalCode?: string;
  saveShippingAddress?: boolean;
  savedAddressId?: string;
  addressLabel?: string;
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
  return `${status === PaymentStatus.failed ? "/payment/failed" : "/payment/success"}?order=${encodeURIComponent(orderCode)}`;
}

function normalizeIdempotencyKey(request: Request, body: PaymentBody, userId: string | null) {
  const supplied = clean(request.headers.get("idempotency-key") || body.idempotencyKey, 2_000);
  if (!supplied) return null;
  return crypto.createHash("sha256").update(`${userId ?? "guest"}:${supplied}`).digest("hex");
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "idempotencyKey")
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function requestFingerprint(body: PaymentBody) {
  return crypto.createHash("sha256").update(canonicalJson(body)).digest("hex");
}

function jsonObject(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function validIranPhone(value: string) {
  const normalized = value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/\D/g, "");
  return /^(?:98|0)?9\d{9}$/.test(normalized);
}

function normalizePostalCode(value: unknown) {
  return clean(value, 20)
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/\D/g, "")
    .slice(0, 10);
}

function isPublicReviewStatus(status: ReviewStatus) {
  return status === ReviewStatus.approved || status === ReviewStatus.published;
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست باید از خود سایت رواج ارسال شود." }, { status: 403 });
  const bodyResult = await readBoundedJsonObject(request, 128 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as PaymentBody;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای شروع پرداخت ابتدا وارد شو." }, { status: 401 });
  const clientIp = getClientIp(request);
  const deviceFingerprint = deviceFingerprintFromRequest(request);
  const limit = await consumeRateLimit({ namespace: "payment-start", identifier: `${userId}:${clientIp}`, limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const idempotencyKey = normalizeIdempotencyKey(request, body, userId);
  if (!idempotencyKey) {
    return NextResponse.json({ message: "شناسه یکتای پرداخت ارسال نشده است؛ صفحه را تازه کن و دوباره تلاش کن." }, { status: 400 });
  }

  const fingerprint = requestFingerprint(body);
  const requestedPurpose = clean(body.purpose, 40);
  const hasCampaignTarget = Boolean(clean(body.campaignId) || clean(body.campaignSlug));
  const hasNeedTarget = Boolean(clean(body.needSlug));
  const isWalletTopup = requestedPurpose === PaymentPurpose.wallet_topup;
  const isPromotionPurchase = requestedPurpose === PaymentPurpose.promotion_purchase && Boolean(clean(body.promotionOrderId));
  const isSubscriptionPayment = requestedPurpose === PaymentPurpose.subscription_payment && Boolean(clean(body.planKey));
  const isB2BPurchase = requestedPurpose === PaymentPurpose.b2b_purchase && Boolean(clean(body.insightSlug));
  const isRevenuePurchase = isPromotionPurchase || isSubscriptionPayment || isB2BPurchase;
  const manualCampaignTransfer = body.decision === "manual" && hasCampaignTarget && clean(body.gatewayKey, 40) === "card-to-card" && !isWalletTopup && !isRevenuePurchase;
  const manualNeedTransfer = body.decision === "manual" && hasNeedTarget && clean(body.gatewayKey, 40) === "card-to-card" && !isWalletTopup && !isRevenuePurchase;
  const manualSupportTransfer = manualCampaignTransfer || manualNeedTransfer;
  if (body.decision === "manual" && !manualSupportTransfer) return NextResponse.json({ message: "روش پرداخت دستی برای این هدف معتبر نیست." }, { status: 400 });
  if (manualSupportTransfer && body.useWallet) return NextResponse.json({ message: "پرداخت ترکیبی کیف پول و کارت‌به‌کارت پشتیبانی نمی‌شود." }, { status: 400 });
  if (isWalletTopup) {
    const topupLimits = await Promise.all([
      consumeRateLimit({ namespace: "wallet-topup-pay-user-hour", identifier: userId, limit: 5, windowSeconds: 60 * 60 }),
      consumeRateLimit({ namespace: "wallet-topup-pay-user-day", identifier: userId, limit: 20, windowSeconds: 24 * 60 * 60 }),
      consumeRateLimit({ namespace: "wallet-topup-pay-ip-hour", identifier: clientIp, limit: 10, windowSeconds: 60 * 60 }),
      consumeRateLimit({ namespace: "wallet-topup-pay-device-hour", identifier: deviceFingerprint, limit: 5, windowSeconds: 60 * 60 }),
    ]);
    const rejected = topupLimits.find((entry) => !entry.allowed);
    if (rejected) return rateLimitResponse(rejected.retryAfter);
    if (!clean(body.attemptToken, 120)) {
      return NextResponse.json({ message: "شناسه تلاش شارژ معتبر نیست؛ شارژ را دوباره از صفحه کیف پول شروع کن." }, { status: 400 });
    }
  }
  const targetCount = Number(hasCampaignTarget) + Number(hasNeedTarget) + Number(isWalletTopup) + Number(isPromotionPurchase) + Number(isSubscriptionPayment) + Number(isB2BPurchase);
  if (targetCount !== 1) {
    return NextResponse.json({ message: "هر پرداخت باید دقیقاً یک هدف معتبر داشته باشد." }, { status: 400 });
  }
  if (hasNeedTarget && (!manualNeedTransfer || requestedPurpose !== PaymentPurpose.need_support)) {
    return NextResponse.json({ code: "NEED_PAYMENT_METHOD_UNAVAILABLE", message: "در حال حاضر حمایت مالی از نیاز فقط از مسیر کارت‌به‌کارتِ تأییدشده قابل ثبت است." }, { status: 409 });
  }
  if (hasNeedTarget && process.env.NEED_REAL_PAYMENTS_ENABLED !== "true") {
    return NextResponse.json({ code: "NEED_PAYMENTS_NOT_READY", message: "حمایت مالی نیازها تا تکمیل شرایط نگهداری و بازپرداخت وجه فعال نیست." }, { status: 503 });
  }

  const duplicate = await prisma.payment.findUnique({
    where: { idempotencyKey },
    select: { orderCode: true, status: true, metadata: true, cardTransferTopup: { select: { id: true } } },
  });
  if (duplicate) {
    const storedFingerprint = jsonObject(duplicate.metadata).requestFingerprint;
    if (typeof storedFingerprint === "string" && storedFingerprint !== fingerprint) {
      return NextResponse.json({ message: "این شناسه پرداخت قبلاً برای درخواست دیگری استفاده شده است؛ دوباره تلاش کن." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, duplicate: true, orderCode: duplicate.orderCode, status: duplicate.status, redirectTo: duplicate.cardTransferTopup ? `/payment/card-to-card/${encodeURIComponent(duplicate.cardTransferTopup.id)}` : receiptHref(duplicate.status, duplicate.orderCode) });
  }
  const status = manualSupportTransfer ? PaymentStatus.pending_gateway : body.decision === "success" ? PaymentStatus.success : PaymentStatus.failed;
  let amount = typeof body.amount === "number" ? body.amount : toNumber(body.amountLabel ?? body.amount);
  let title = clean(body.title) || "پرداخت سفارش رواج";
  let campaignId = clean(body.campaignId) || null;
  let needId: string | null = null;
  let entityKind: "campaign" | "need" | null = null;
  let entitySlug: string | null = null;
  let entityName: string | null = null;
  let entityOwnerId: string | null = null;
  const paymentPurpose = isWalletTopup
    ? PaymentPurpose.wallet_topup
    : hasCampaignTarget
      ? PaymentPurpose.campaign_support
      : isPromotionPurchase
        ? PaymentPurpose.promotion_purchase
        : isSubscriptionPayment
          ? PaymentPurpose.subscription_payment
          : isB2BPurchase
            ? PaymentPurpose.b2b_purchase
            : PaymentPurpose.need_support;
  let billingWorkspaceId: string | null = null;
  if (!isRevenuePurchase) {
    const personalMembership = await getWorkspaceMembership(userId, "ws_personal_" + userId);
    if (
      !personalMembership ||
      personalMembership.status !== "active" ||
      personalMembership.role !== WorkspaceMemberRole.owner ||
      personalMembership.workspace.type !== WorkspaceType.personal ||
      personalMembership.workspace.status !== "active" ||
      personalMembership.workspace.createdByUserId !== userId
    ) {
      return NextResponse.json(
        { message: "فضای شخصی فعال و متعلق به این حساب برای ثبت پرداخت پیدا نشد. وضعیت حساب را بررسی کن." },
        { status: 409 },
      );
    }
    billingWorkspaceId = personalMembership.workspace.id;
  }
  let promotionTarget: { id: string; price: number; productId: string; packageId: string; durationDays: number; packageTitle: string } | null = null;
  let subscriptionTarget: { planId: string; planKey: string; planName: string; billingCycle: BillingCycle; periodAmount: number } | null = null;
  let verifiedTopupAttempt: ReturnType<typeof verifyWalletTopupAttemptToken> = null;
  let campaignSettlementVerified = false;
  let amountLockedByTarget = false;
  let shippingDetails = {
    savedAddressId: clean(body.savedAddressId, 120) || null,
    recipientName: clean(body.recipientName, 120),
    recipientPhone: clean(body.recipientPhone, 30),
    province: clean(body.shippingProvince, 80),
    city: clean(body.shippingCity, 80),
    address: clean(body.shippingAddress, 800),
    postalCode: normalizePostalCode(body.postalCode),
  };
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
    deliveryDaysAfterEnd?: number | null;
    requiresShipping: boolean;
    addressRequired: boolean;
    perUserLimit?: number | null;
    shippingCost?: number;
    pickupInstructions?: string | null;
  } | null = null;

  if (isWalletTopup) {
    amount = typeof body.amount === "number" ? Math.trunc(body.amount) : toNumber(body.amountLabel ?? body.amount);
    title = "شارژ کیف پول رواج";
    if (amount < CAMPAIGN_PAYMENT_MIN || amount > CAMPAIGN_PAYMENT_MAX) {
      return NextResponse.json({ message: "مبلغ شارژ باید بین ۱۰ هزار تا یک میلیارد تومان باشد." }, { status: 400 });
    }
    verifiedTopupAttempt = verifyWalletTopupAttemptToken(clean(body.attemptToken, 2_000), { userId, amount });
    if (!verifiedTopupAttempt) {
      return NextResponse.json({ message: "شناسه تلاش شارژ نامعتبر یا منقضی است؛ شارژ را دوباره از صفحه کیف پول شروع کن." }, { status: 400 });
    }
  }

  if (isRevenuePurchase) {
    if (body.useWallet) {
      return NextResponse.json({ message: "خریدهای تجاری از درگاه پرداخت می‌شوند و از کیف پول شخصی استفاده نمی‌کنند." }, { status: 409 });
    }
    const requestedWorkspaceId = clean(body.workspaceId, 160) || null;
    const activeMembership = requestedWorkspaceId
      ? await getWorkspaceMembership(userId, requestedWorkspaceId)
      : await getActiveWorkspaceForUser(userId);
    if (
      !activeMembership ||
      activeMembership.status !== "active" ||
      activeMembership.workspace.status !== "active"
    ) {
      return NextResponse.json({ message: "به هویت انتخاب‌شده دسترسی فعال نداری." }, { status: 403 });
    }
    if (!canManageWorkspaceFinance(activeMembership.role)) {
      return NextResponse.json({ message: "در هویت انتخاب‌شده دسترسی مالی نداری." }, { status: 403 });
    }
    billingWorkspaceId = activeMembership.workspace.id;

    if (isPromotionPurchase) {
      const orderId = clean(body.promotionOrderId, 160);
      const order = await prisma.promotionOrder.findFirst({
        where: { id: orderId, workspaceId: billingWorkspaceId },
        include: { package: true, product: { select: { ownerWorkspaceId: true, creatorId: true, title: true } } },
      });
      const payablePromotionStatuses = new Set<PromotionStatus>([
        PromotionStatus.draft,
        PromotionStatus.pending_payment,
        PromotionStatus.failed,
      ]);
      if (!order || !payablePromotionStatuses.has(order.status)) {
        return NextResponse.json({ message: "سفارش پروموشن معتبر یا قابل پرداخت نیست." }, { status: 404 });
      }
      const ownsPromotionProduct = order.product.ownerWorkspaceId === billingWorkspaceId
        || (activeMembership.workspace.type === WorkspaceType.personal && !order.product.ownerWorkspaceId && order.product.creatorId === userId);
      if (!ownsPromotionProduct || !order.package.active || order.price <= 0) {
        return NextResponse.json({ message: "پکیج یا محصول این پروموشن دیگر قابل خرید نیست." }, { status: 409 });
      }
      amount = order.price;
      title = `پروموشن ${order.product.title} — ${order.package.title}`;
      amountLockedByTarget = true;
      promotionTarget = { id: order.id, price: order.price, productId: order.productId, packageId: order.packageId, durationDays: order.package.durationDays, packageTitle: order.package.title };
    }

    if (isSubscriptionPayment) {
      const planKey = clean(body.planKey, 80).toLowerCase();
      const requestedCycle = clean(body.billingCycle, 20).toLowerCase();
      if (planKey !== RAWAG_PLUS_PLAN_KEY) {
        return NextResponse.json({ message: "در این دوره فقط خرید رواج پلاس ارائه می‌شود." }, { status: 409 });
      }
      if (requestedCycle && requestedCycle !== BillingCycle.monthly) {
        return NextResponse.json({ message: "عرضهٔ جدید رواج پلاس فعلاً فقط ماهانه است." }, { status: 409 });
      }
      const cycle = BillingCycle.monthly;
      if (!isRawagPlusSaleAllowed({ planKey, billingCycle: cycle })) {
        return NextResponse.json({ message: "فروش رواج پلاس هنوز برای این محیط فعال نشده است." }, { status: 409 });
      }
      const plan = await prisma.plan.findUnique({ where: { key: planKey } });
      if (!plan || !plan.active) return NextResponse.json({ message: "پلن انتخاب‌شده فعال نیست." }, { status: 404 });
      const periodAmount = plan.monthlyPrice;
      if (periodAmount <= 0) return NextResponse.json({ message: "قیمت این پلن هنوز برای فروش تنظیم نشده است." }, { status: 409 });
      amount = periodAmount;
      title = `اشتراک ${RAWAG_PLAN_DISPLAY_NAMES.pro} — ماهانه`;
      amountLockedByTarget = true;
      subscriptionTarget = { planId: plan.id, planKey: plan.key, planName: RAWAG_PLAN_DISPLAY_NAMES.pro, billingCycle: cycle, periodAmount };
    }

    if (isB2BPurchase) {
      return NextResponse.json(
        { message: "فروش جدید گزارش‌های B2B در برنامهٔ فعلی رواج ارائه نمی‌شود." },
        { status: 410 },
      );
    }
  }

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
    const lifecycleAccess = canAcceptCampaignPayment({ lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: true, endAt: campaign.endAt });
    if (!lifecycleAccess.ok) return NextResponse.json({ message: lifecycleAccess.reason }, { status: 409 });
    if (campaign.ownerWorkspaceId) {
      const payoutAccount = await prisma.payoutAccount.findFirst({
        where: { workspaceId: campaign.ownerWorkspaceId, status: "verified", isDefault: true },
        select: { id: true },
      });
      const legacyWorkspaceCreator = payoutAccount
        ? null
        : await prisma.creator.findUnique({ where: { workspaceId: campaign.ownerWorkspaceId }, select: { metadata: true } });
      campaignSettlementVerified = Boolean(payoutAccount) || isCreatorSettlementVerified(legacyWorkspaceCreator?.metadata);
    } else {
      const creator = campaign.creatorId
        ? await prisma.creator.findUnique({ where: { userId: campaign.creatorId }, select: { metadata: true } })
        : null;
      campaignSettlementVerified = isCreatorSettlementVerified(creator?.metadata);
    }
    const meta = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata)
      ? campaign.metadata as Record<string, unknown>
      : {};

    const allowOpenSupport = Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0;
    const openSupportMinAmount = parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge);
    const rewardKey = clean(body.rewardId);
    if (rewardKey === "open-support" && allowOpenSupport) {
      reward = { id: "open-support", legacyId: "open-support", title: "حمایت بدون هدیه", description: null, amount: openSupportMinAmount, capacity: null, reservedCount: 0, kind: "donation", deliveryEstimate: null, deliveryDaysAfterEnd: null, requiresShipping: false, addressRequired: false, perUserLimit: null, shippingCost: 0, pickupInstructions: null };
    } else {
      const selected = campaign.rewardTiers.find((item) => item.id === rewardKey || item.legacyId === rewardKey);
      if (selected) reward = selected;
    }
    if (!reward || reward.amount <= 0) return NextResponse.json({ message: "سطح همراهی انتخاب‌شده معتبر نیست." }, { status: 400 });

    const needsShipping = reward.requiresShipping;
    if ((status === PaymentStatus.success || manualCampaignTransfer) && needsShipping) {
      if (shippingDetails.savedAddressId === "profile-default") {
        const profileAddress = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, phone: true, city: true, address: true, postalCode: true },
        });
        const location = parseIranLocation(profileAddress?.city);
        shippingDetails = {
          savedAddressId: "profile-default",
          recipientName: clean(profileAddress?.name, 120),
          recipientPhone: clean(profileAddress?.phone, 30),
          province: location.province,
          city: location.city,
          address: clean(profileAddress?.address, 800),
          postalCode: normalizePostalCode(profileAddress?.postalCode),
        };
      } else if (shippingDetails.savedAddressId) {
        const storedAddress = await prisma.userAddress.findFirst({
          where: { id: shippingDetails.savedAddressId, userId },
          select: { id: true, recipientName: true, recipientPhone: true, province: true, city: true, address: true, postalCode: true },
        });
        if (!storedAddress) return NextResponse.json({ message: "آدرس ذخیره‌شده انتخاب‌شده معتبر نیست." }, { status: 400 });
        shippingDetails = {
          savedAddressId: storedAddress.id,
          recipientName: storedAddress.recipientName,
          recipientPhone: storedAddress.recipientPhone,
          province: storedAddress.province,
          city: storedAddress.city,
          address: storedAddress.address,
          postalCode: normalizePostalCode(storedAddress.postalCode),
        };
      }

      if (shippingDetails.recipientName.length < 3) return NextResponse.json({ message: "نام گیرنده را کامل وارد کن." }, { status: 400 });
      if (!validIranPhone(shippingDetails.recipientPhone)) return NextResponse.json({ message: "شماره همراه گیرنده معتبر نیست." }, { status: 400 });
      if (!IRAN_PROVINCES.includes(shippingDetails.province as (typeof IRAN_PROVINCES)[number]) || !citiesForProvince(shippingDetails.province).includes(shippingDetails.city as never)) return NextResponse.json({ message: "استان و شهر تحویل معتبر نیست." }, { status: 400 });
      if (reward.addressRequired && shippingDetails.address.length < 10) return NextResponse.json({ message: "نشانی تحویل را کامل وارد کن." }, { status: 400 });
      if (reward.addressRequired && shippingDetails.postalCode.length !== 10) return NextResponse.json({ message: "کد پستی برای ارسال پستی باید دقیقاً ۱۰ رقم باشد." }, { status: 400 });
    }

    campaignId = campaign.id;
    if (reward.id === "open-support") {
      amount = reward.amount;
    } else {
      amount = reward.amount + Math.max(0, reward.shippingCost ?? 0);
    }
    amountLockedByTarget = true;
    title = `همراهی ${campaign.title} — ${reward.title}`;
    entityKind = "campaign";
    entitySlug = campaign.slug;
    entityName = campaign.title;
    entityOwnerId = campaign.creatorId;
  }

  if (!entityKind && body.needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: clean(body.needSlug) }, select: { id: true, slug: true, title: true, authorUserId: true, ownerWorkspaceId: true, contentKind: true, status: true, metadata: true } });
    const needMeta = need?.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata) ? need.metadata as Record<string, unknown> : {};
    if (!need || need.contentKind !== "need" || !isPublicReviewStatus(need.status) || needMeta.allowPublic === false) return NextResponse.json({ message: "نیاز قابل پرداخت پیدا نشد." }, { status: 404 });
    if (await userCanManageOwnedEntity({ userId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId })) {
      return NextResponse.json({ message: "نمی‌توانی برای نیاز متعلق به خودت حمایت مالی ثبت کنی." }, { status: 409 });
    }
    entityKind = "need"; entitySlug = need.slug; entityName = need.title; entityOwnerId = need.authorUserId;
    needId = need.id;
    title = `حمایت از نیاز «${need.title}»`;
  }
  if (!isWalletTopup && !isRevenuePurchase && (!entityKind || !entitySlug)) return NextResponse.json({ message: "پرداخت فقط باید از یک همراهی یا خرید معتبر آغاز شود." }, { status: 400 });
  if (amount <= 0 || amount > CAMPAIGN_PAYMENT_MAX) {
    return NextResponse.json({ message: "مبلغ پرداخت انتخاب‌شده معتبر نیست." }, { status: 400 });
  }
  if (!amountLockedByTarget && amount < CAMPAIGN_PAYMENT_MIN) {
    return NextResponse.json({ message: "مبلغ پرداخت باید حداقل ۱۰ هزار تومان باشد." }, { status: 400 });
  }

  const walletSnapshot = isWalletTopup || isRevenuePurchase ? null : await getWalletSnapshot(userId);
  const walletPreview = isWalletTopup || isRevenuePurchase
    ? { bonusAmount: 0, cashAmount: 0, walletAmount: 0, gatewayAmount: amount }
    : planWalletPayment(amount, walletSnapshot!, Boolean(body.useWallet));
  const gatewayRequired = !manualSupportTransfer && (status !== PaymentStatus.success || isWalletTopup || walletPreview.gatewayAmount > 0);
  const gateway = gatewayRequired
    ? await getAuthorizedPaymentGateway(clean(body.gatewayKey, 40), userId)
    : null;
  const cardSettings = manualSupportTransfer
    ? await prisma.cardTransferConfig.findUnique({ where: { id: "main" } })
    : null;
  if (manualSupportTransfer && (!cardSettings?.enabled || !normalizeCardNumber(cardSettings.cardNumber) || !cardSettings.cardholderName || !cardSettings.bankName || !privateBlobCommandOptions())) {
    return NextResponse.json({ message: "کارت‌به‌کارت برای این پرداخت فعال نیست." }, { status: 503 });
  }
  if (gatewayRequired && !gateway) return NextResponse.json({ message: "برای بخش بانکی پرداخت، یک درگاه مجاز انتخاب کن." }, { status: 403 });

  if (campaign) {
    const gatewayAllowed = gateway
      ? campaignGatewayCanProcess(gateway, campaign, campaignSettlementVerified)
      : campaignWalletCanProcess(campaign, campaignSettlementVerified);
    if (!gatewayAllowed) {
      return NextResponse.json({
        message: gateway?.mode === "sandbox"
          ? "پرداخت این همراهی در وضعیت فعلی از این درگاه قابل انجام نیست."
          : "پرداخت عملیاتی این همراهی تا تأیید حساب تسویه سازنده در دسترس نیست.",
      }, { status: 409 });
    }
    if (gateway?.mode === "sandbox" && body.useWallet) {
      return NextResponse.json({ message: "در این نوع پرداخت نمی‌توان از موجودی کیف پول استفاده کرد." }, { status: 409 });
    }
  }

  const payer = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }) : null;
  const sandboxGateway = gateway?.mode === "sandbox";
  const orderCode = `${isWalletTopup ? "RVJ-WALLET" : "RVJ-PAY"}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
  const gatewayReference = gateway
    ? `${sandboxGateway ? "SBX" : "PAY"}-${crypto.randomBytes(8).toString("hex").toUpperCase()}`
    : `WALLET-${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
  const privacyMode = normalizePrivacyMode(body.privacyMode);
  const displayName = privacyMode === "display_name" ? clean(body.publicDisplayName, 80) : privacyMode === "public" ? clean(payer?.name, 80) : null;

  class CapacityError extends Error {}
  class ShippingAddressError extends Error {}
  class PerUserLimitError extends Error {
    constructor(public readonly limit: number) {
      super(`هر کاربر حداکثر ${limit.toLocaleString("fa-IR")} بار می‌تواند این سطح را انتخاب کند.`);
    }
  }
  class PaymentTargetChangedError extends Error {}
  let payment: { id: string; orderCode: string; status: PaymentStatus };
  let manualTransferId: string | null = null;
  try {
    payment = await prisma.$transaction(async (tx) => {
      // The public availability check above is only an early UX guard. The
      // authoritative decision is repeated after taking the same finance lock
      // used by lifecycle closing/refunds, so a payment cannot slip in after a
      // campaign ends or while its reward is being changed.
      if (campaignId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
        const currentCampaign = await tx.campaign.findUnique({
          where: { id: campaignId },
          select: { status: true, lifecycleStatus: true, paymentEnabled: true, endAt: true, metadata: true, creatorId: true, ownerWorkspaceId: true },
        });
        if (!currentCampaign || !isPublicReviewStatus(currentCampaign.status)) throw new PaymentTargetChangedError();
        let currentSettlementVerified = false;
        if (currentCampaign.ownerWorkspaceId) {
          const workspacePayout = await tx.payoutAccount.findFirst({
            where: { workspaceId: currentCampaign.ownerWorkspaceId, status: "verified", isDefault: true },
            select: { id: true },
          });
          const legacyWorkspaceCreator = workspacePayout
            ? null
            : await tx.creator.findUnique({ where: { workspaceId: currentCampaign.ownerWorkspaceId }, select: { metadata: true } });
          currentSettlementVerified = Boolean(workspacePayout) || isCreatorSettlementVerified(legacyWorkspaceCreator?.metadata);
        } else {
          const currentCreator = currentCampaign.creatorId
            ? await tx.creator.findUnique({ where: { userId: currentCampaign.creatorId }, select: { metadata: true } })
            : null;
          currentSettlementVerified = isCreatorSettlementVerified(currentCreator?.metadata);
        }
        const currentGatewayAllowed = gateway
          ? campaignGatewayCanProcess(gateway, currentCampaign, currentSettlementVerified)
          : campaignWalletCanProcess(currentCampaign, currentSettlementVerified);
        if (!currentGatewayAllowed) {
          throw new PaymentTargetChangedError(
            gateway?.mode === "sandbox"
              ? "پرداخت این همراهی در وضعیت فعلی از این درگاه قابل انجام نیست."
              : "دریافت وجه عملیاتی این همراهی تا تأیید حساب تسویه سازنده متوقف است.",
          );
        }
        if (gateway?.mode === "sandbox" && body.useWallet) {
          throw new PaymentTargetChangedError("در این نوع پرداخت نمی‌توان از موجودی کیف پول استفاده کرد.");
        }

        if (reward?.id === "open-support") {
          const currentMeta = currentCampaign.metadata && typeof currentCampaign.metadata === "object" && !Array.isArray(currentCampaign.metadata)
            ? currentCampaign.metadata as Record<string, unknown>
            : {};
          const currentOpenSupportAllowed = Boolean(currentMeta.allowOpenSupport) || parseCampaignAmount(currentMeta.minPledge) > 0;
          const currentOpenSupportMinimum = parseCampaignAmount(currentMeta.openSupportMinAmount ?? currentMeta.minPledge);
          if (!currentOpenSupportAllowed || currentOpenSupportMinimum !== reward.amount || amount !== currentOpenSupportMinimum) {
            throw new PaymentTargetChangedError();
          }
        } else if (reward) {
          const currentReward = await tx.campaignReward.findFirst({
            where: { id: reward.id, campaignId, active: true },
            select: {
              title: true,
              description: true,
              amount: true,
              capacity: true,
              kind: true,
              deliveryEstimate: true,
              deliveryDaysAfterEnd: true,
              requiresShipping: true,
              addressRequired: true,
              perUserLimit: true,
              shippingCost: true,
              pickupInstructions: true,
            },
          });
          if (
            !currentReward
            || currentReward.title !== reward.title
            || currentReward.description !== (reward.description ?? null)
            || currentReward.deliveryEstimate !== (reward.deliveryEstimate ?? null)
            || currentReward.deliveryDaysAfterEnd !== (reward.deliveryDaysAfterEnd ?? null)
            || currentReward.amount !== reward.amount
            || currentReward.capacity !== reward.capacity
            || currentReward.kind !== reward.kind
            || currentReward.requiresShipping !== reward.requiresShipping
            || currentReward.addressRequired !== reward.addressRequired
            || currentReward.perUserLimit !== (reward.perUserLimit ?? null)
            || currentReward.shippingCost !== (reward.shippingCost ?? 0)
            || currentReward.pickupInstructions !== (reward.pickupInstructions ?? null)
            || amount !== reward.amount + Math.max(0, reward.shippingCost ?? 0)
          ) {
            throw new PaymentTargetChangedError();
          }
          if (status === PaymentStatus.success) {
            if (currentReward.perUserLimit != null) {
              const userRewardOrders = await tx.campaignOrder.count({
                where: {
                  campaignId,
                  userId,
                  rewardId: reward.id,
                  payment: { status: PaymentStatus.success },
                  fulfillmentStatus: { notIn: ["canceled", "returned"] },
                },
              });
              if (userRewardOrders >= currentReward.perUserLimit) {
                throw new PerUserLimitError(currentReward.perUserLimit);
              }
            }
            const reserved = await tx.campaignReward.updateMany({
              where: {
                id: reward.id,
                campaignId,
                active: true,
                ...(currentReward.capacity == null ? {} : { reservedCount: { lt: currentReward.capacity } }),
              },
              data: { reservedCount: { increment: 1 } },
            });
            if (reserved.count !== 1) throw new CapacityError();
          }
        }
      }

      if (needId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`need-payment:${needId}`}))`;
        const currentNeed = await tx.need.findUnique({
          where: { id: needId },
          select: { status: true, metadata: true },
        });
        const currentNeedMeta = currentNeed?.metadata && typeof currentNeed.metadata === "object" && !Array.isArray(currentNeed.metadata)
          ? currentNeed.metadata as Record<string, unknown>
          : {};
        if (!currentNeed || !isPublicReviewStatus(currentNeed.status) || currentNeedMeta.allowPublic === false) {
          throw new PaymentTargetChangedError();
        }
      }

      const existingInteraction = status === PaymentStatus.success && entityKind && entitySlug
        ? await tx.entityInteraction.findUnique({
            where: {
              userId_entityType_slug_type: {
                userId,
                entityType: entityKind,
                slug: entitySlug,
                type: entityKind === "need" ? "willing_to_pay" : "support",
              },
            },
            select: { id: true },
          })
        : null;
      const created = await tx.payment.create({
        data: {
          orderCode,
          idempotencyKey,
          title,
          amount,
          currency: CAMPAIGN_CURRENCY,
          status: gateway || manualSupportTransfer ? PaymentStatus.pending_gateway : PaymentStatus.created,
          purpose: paymentPurpose,
          method: manualSupportTransfer ? PaymentMethod.manual_card_to_card : gateway
            ? sandboxGateway
              ? PaymentMethod.mock_gateway
              : walletPreview.walletAmount > 0
                ? PaymentMethod.mixed
                : PaymentMethod.gateway
            : PaymentMethod.wallet,
          mock: sandboxGateway,
          gatewayRef: manualSupportTransfer ? null : gatewayReference,
          userId,
          billingWorkspaceId,
          campaignId,
          needId,
          gatewayId: gateway?.id ?? null,
          metadata: {
            demoOnly: sandboxGateway,
            paymentMode: manualSupportTransfer ? "manual_card_to_card" : sandboxGateway ? "sandbox" : gateway ? "gateway" : "wallet",
            affectsTestData: sandboxGateway,
            gatewayKey: gateway?.key ?? null,
            gatewayName: gateway?.displayName ?? null,
            gatewayProvider: gateway?.provider ?? null,
            orderReference: clean(body.orderReference) || null,
            payerName: payer?.name ?? null,
            payerPhone: payer?.phone ?? null,
            entityKind,
            entitySlug,
            entityName,
            billingWorkspaceId,
            promotionOrderId: promotionTarget?.id ?? null,
            subscriptionPlanKey: subscriptionTarget?.planKey ?? null,
            subscriptionBillingCycle: subscriptionTarget?.billingCycle ?? null,
            rewardId: reward?.id ?? null,
            rewardTitle: reward?.title ?? null,
            rewardKind: reward?.kind ?? null,
            rewardRequiresShipping: reward?.requiresShipping ?? false,
            rewardAddressRequired: reward?.addressRequired ?? false,
            rewardCapacity: reward?.capacity ?? null,
            rewardPerUserLimit: reward?.perUserLimit ?? null,
            privacyMode,
            hideAmount: Boolean(body.hideAmount),
            publicDisplayName: displayName,
            rewardDescription: reward?.description ?? null,
            rewardDeliveryEstimate: reward?.deliveryEstimate ?? null,
            rewardDeliveryDaysAfterEnd: reward?.deliveryDaysAfterEnd ?? null,
            recipientName: reward?.requiresShipping ? shippingDetails.recipientName || null : null,
            recipientPhone: reward?.requiresShipping ? shippingDetails.recipientPhone || null : null,
            shippingProvince: reward?.requiresShipping ? shippingDetails.province || null : null,
            shippingCity: reward?.requiresShipping ? shippingDetails.city || null : null,
            shippingAddress: reward?.requiresShipping ? shippingDetails.address || null : null,
            postalCode: reward?.requiresShipping ? shippingDetails.postalCode || null : null,
            shippingCost: reward?.id === "open-support" ? 0 : Math.max(0, reward?.shippingCost ?? 0),
            rewardBaseAmount: reward?.id === "open-support" ? amount : reward?.amount ?? amount,
            pickupInstructions: reward?.pickupInstructions ?? null,
            savedAddressId: reward?.requiresShipping ? shippingDetails.savedAddressId : null,
            interactionCreatedByPayment: status === PaymentStatus.success && !existingInteraction,
            requestFingerprint: fingerprint,
            clientIp,
            deviceFingerprint,
            topupAttemptNonce: verifiedTopupAttempt?.nonce ?? null,
            topupAttemptExpiresAt: verifiedTopupAttempt?.expiresAt ?? null,
          },
          verifiedAt: null,
          failedAt: null,
        },
        select: { id: true, orderCode: true, status: true },
      });

      if (manualSupportTransfer && cardSettings) {
        const record = await tx.cardTransferTopup.create({
          data: {
            paymentId: created.id, userId, amount,
            cardNumber: normalizeCardNumber(cardSettings.cardNumber)!,
            cardholderName: cardSettings.cardholderName!,
            bankName: cardSettings.bankName,
            status: "awaiting_receipt",
            expiresAt: new Date(Date.now() + CARD_TRANSFER_WINDOW_MS),
          },
          select: { id: true },
        });
        manualTransferId = record.id;
        return created;
      }
      if (!isWalletTopup && !isRevenuePurchase && body.useWallet) {
        await reserveWalletForPayment(tx, {
          userId,
          paymentId: created.id,
          totalAmount: amount,
          gatewayAvailable: Boolean(gateway),
          expiresAt: new Date(Date.now() + 20 * 60 * 1000),
        });
      }
      let callbackEventId: string | null = null;
      if (gateway) {
        const callback = await claimGatewayCallback(tx, {
          paymentId: created.id,
          provider: gateway.provider,
          eventKey: gatewayReference,
          outcome: status === PaymentStatus.success ? "success" : "failed",
          payloadHash: callbackPayloadHash({ idempotencyKey, decision: body.decision, gatewayReference }),
          clientIp,
          deviceFingerprint,
        });
        callbackEventId = callback.event.id;
      }
      const finalized = await finalizePaymentAttempt(tx, {
        paymentId: created.id,
        outcome: status === PaymentStatus.success ? "success" : "failed",
        metadataPatch: {
          gatewayCallbackEventId: callbackEventId,
          gatewayCallbackProcessed: Boolean(callbackEventId),
        },
      });
      if (callbackEventId) await markGatewayCallbackProcessed(tx, callbackEventId);
      const finalPayment = finalized.payment;
      const paymentSucceeded = finalPayment.status === PaymentStatus.success;
      await persistPaymentLifecycleNotification(tx, {
        id: created.id,
        userId,
        status: finalPayment.status,
        amount,
        orderCode: created.orderCode,
        title,
      });

      if (promotionTarget) {
        const now = new Date();
        const endAt = new Date(now.getTime() + Math.max(1, promotionTarget.durationDays) * 86_400_000);
        await tx.promotionOrder.update({
          where: { id: promotionTarget.id },
          data: {
            paymentId: created.id,
            status: paymentSucceeded ? PromotionStatus.active : PromotionStatus.failed,
            startAt: paymentSucceeded ? now : null,
            endAt: paymentSucceeded ? endAt : null,
          },
        });
        if (paymentSucceeded) {
          await tx.analyticsEvent.create({
            data: {
              workspaceId: billingWorkspaceId,
              actorUserId: userId,
              eventType: "PROMOTION_PURCHASE",
              entityType: "product",
              entityId: promotionTarget.productId,
              source: "revenue_checkout",
              metadata: { promotionOrderId: promotionTarget.id, packageId: promotionTarget.packageId, amount } as Prisma.InputJsonValue,
            },
          });
        }
      }

      if (subscriptionTarget && paymentSucceeded && billingWorkspaceId) {
        // Serialize the subscription timeline per Workspace. This prevents two
        // concurrent successful payments from choosing the same next start.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-subscription:${billingWorkspaceId}`}))`;

        const now = new Date();
        const latestUsablePeriod = await tx.subscription.findFirst({
          where: {
            workspaceId: billingWorkspaceId,
            status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
            currentPeriodEnd: { gt: now },
          },
          select: { currentPeriodEnd: true },
          orderBy: [{ currentPeriodEnd: "desc" }, { createdAt: "desc" }],
        });
        const periodStart = latestUsablePeriod?.currentPeriodEnd && latestUsablePeriod.currentPeriodEnd.getTime() > now.getTime()
          ? latestUsablePeriod.currentPeriodEnd
          : now;
        const periodEnd = addBillingPeriod(periodStart, subscriptionTarget.billingCycle);

        const subscription = await tx.subscription.create({
          data: {
            workspaceId: billingWorkspaceId,
            planId: subscriptionTarget.planId,
            status: SubscriptionStatus.active,
            billingCycle: subscriptionTarget.billingCycle,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            accessSource: "paid",
            metadata: {
              purchasedByUserId: userId,
              paymentId: created.id,
              accessSource: "paid",
              queuedAt: now.toISOString(),
            } as Prisma.InputJsonValue,
          },
        });
        await tx.subscriptionPayment.create({
          data: { subscriptionId: subscription.id, paymentId: created.id, periodStart, periodEnd },
        });
        await persistPlusStartedNotification(tx, {
          subscriptionId: subscription.id,
          userId,
          startsAt: periodStart,
          endsAt: periodEnd,
          accessSource: "paid",
        });
        await tx.analyticsEvent.create({
          data: {
            workspaceId: billingWorkspaceId,
            actorUserId: userId,
            eventType: "SUBSCRIPTION_PURCHASE",
            entityType: "subscription",
            entityId: subscription.id,
            source: "revenue_checkout",
            metadata: {
              planKey: subscriptionTarget.planKey,
              billingCycle: subscriptionTarget.billingCycle,
              amount,
              periodStart: periodStart.toISOString(),
              periodEnd: periodEnd.toISOString(),
              queued: periodStart.getTime() > now.getTime(),
            } as Prisma.InputJsonValue,
          },
        });
      }

      if (campaignId && paymentSucceeded) {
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
            rewardAmount: reward?.id === "open-support" ? amount : reward?.amount ?? amount,
            rewardDeliveryEstimate: reward?.deliveryEstimate ?? null,
            rewardDeliveryDaysAfterEnd: reward?.deliveryDaysAfterEnd ?? null,
            rewardRequiresShipping: reward?.requiresShipping ?? false,
            rewardAddressRequired: reward?.addressRequired ?? false,
            rewardCapacity: reward?.capacity ?? null,
            rewardPerUserLimit: reward?.perUserLimit ?? null,
            rewardShippingCost: reward?.id === "open-support" ? 0 : Math.max(0, reward?.shippingCost ?? 0),
            rewardPickupInstructions: reward?.pickupInstructions ?? null,
            amount,
            fulfillmentStatus: reward?.id === "open-support" || reward?.kind === "donation"
              ? "no_fulfillment_required"
              : "pending_preparation",
            privacyMode,
            hideAmount: Boolean(body.hideAmount),
            publicDisplayName: displayName,
            recipientName: reward?.requiresShipping ? shippingDetails.recipientName || null : null,
            recipientPhone: reward?.requiresShipping ? shippingDetails.recipientPhone || null : null,
            shippingProvince: reward?.requiresShipping ? shippingDetails.province || null : null,
            shippingCity: reward?.requiresShipping ? shippingDetails.city || null : null,
            shippingAddress: reward?.requiresShipping ? shippingDetails.address || null : null,
            postalCode: reward?.requiresShipping ? shippingDetails.postalCode || null : null,
          },
        });
        if (reward?.requiresShipping) {
          const selectedAddressId = shippingDetails.savedAddressId ?? "";
          if (selectedAddressId && selectedAddressId !== "profile-default") {
            const ownedAddress = await tx.userAddress.findFirst({
              where: { id: selectedAddressId, userId },
              select: { id: true },
            });
            if (!ownedAddress) throw new ShippingAddressError("آدرس ذخیره‌شده انتخاب‌شده معتبر نیست.");
          }

          if (body.saveShippingAddress && !selectedAddressId) {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
            const province = shippingDetails.province;
            const city = shippingDetails.city;
            const address = shippingDetails.address;
            const postalCode = shippingDetails.postalCode;
            const recipientName = shippingDetails.recipientName;
            const recipientPhone = shippingDetails.recipientPhone;
            const currentAddress = await tx.userAddress.findFirst({
              where: { userId },
              orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
              select: { id: true },
            });
            const addressData = {
              label: clean(body.addressLabel, 80) || "نشانی حساب",
              recipientName,
              recipientPhone,
              province,
              city,
              address,
              postalCode,
              isDefault: true,
            };
            if (currentAddress) {
              await tx.userAddress.deleteMany({ where: { userId, NOT: { id: currentAddress.id } } });
              await tx.userAddress.update({ where: { id: currentAddress.id }, data: addressData });
            } else {
              await tx.userAddress.create({ data: { userId, ...addressData } });
            }
            await tx.user.update({
              where: { id: userId },
              data: {
                city: formatIranLocation(province, city) || null,
                address,
                postalCode,
              },
            });
          }
        }
      }

      if (paymentSucceeded && campaignId && entitySlug) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "campaign", slug: entitySlug, type: "support" } },
          create: { userId, entityType: "campaign", slug: entitySlug, type: "support" },
          update: {},
        });
        await reconcileCampaignFinancials(tx, campaignId);
      }

      if (paymentSucceeded && entityKind === "need" && entitySlug) {
        await tx.entityInteraction.upsert({
          where: { userId_entityType_slug_type: { userId, entityType: "need", slug: entitySlug, type: "willing_to_pay" } },
          create: { userId, entityType: "need", slug: entitySlug, type: "willing_to_pay" },
          update: {},
        });
        await reconcileNeedFinancials(tx, entitySlug);
      }
      return finalPayment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    if (error instanceof CapacityError) return NextResponse.json({ message: "ظرفیت این هدیه تکمیل شده است؛ سطح دیگری را انتخاب کن." }, { status: 409 });
    if (error instanceof PerUserLimitError) return NextResponse.json({ message: error.message }, { status: 409 });
    if (error instanceof ShippingAddressError) return NextResponse.json({ message: error.message }, { status: 400 });
    if (error instanceof PaymentTargetChangedError) {
      return NextResponse.json({ message: error.message || "وضعیت همراهی، نیاز یا هدیه تغییر کرده است؛ صفحه را تازه کن." }, { status: 409 });
    }
    if (error instanceof WalletGatewayRequiredError) return NextResponse.json({ message: error.message }, { status: 400 });
    if (error instanceof WalletBalanceChangedError) return NextResponse.json({ message: error.message }, { status: 409 });
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") {
      const existing = await prisma.payment.findUnique({
        where: { idempotencyKey },
        select: { orderCode: true, status: true, metadata: true, cardTransferTopup: { select: { id: true } } },
      });
      if (existing) {
        const storedFingerprint = jsonObject(existing.metadata).requestFingerprint;
        if (typeof storedFingerprint === "string" && storedFingerprint !== fingerprint) {
          return NextResponse.json({ message: "این شناسه پرداخت هم‌زمان برای درخواست دیگری استفاده شد؛ دوباره تلاش کن." }, { status: 409 });
        }
        return NextResponse.json({ ok: true, duplicate: true, orderCode: existing.orderCode, status: existing.status, redirectTo: existing.cardTransferTopup ? `/payment/card-to-card/${encodeURIComponent(existing.cardTransferTopup.id)}` : receiptHref(existing.status, existing.orderCode) });
      }
    }
    if (code === "P2034") return NextResponse.json({ message: "ثبت هم‌زمان دیگری انجام شد؛ دوباره تلاش کن." }, { status: 409 });

    const requestId = crypto.randomUUID();
    console.error("[payments] unexpected payment failure", {
      requestId,
      userId,
      campaignSlug: clean(body.campaignSlug, 160) || null,
      rewardId: clean(body.rewardId, 160) || null,
      needSlug: clean(body.needSlug, 160) || null,
      gatewayKey: clean(body.gatewayKey, 80) || null,
      amount,
      code: code || null,
      constraint: error && typeof error === "object" && "constraint" in error
        ? String(error.constraint)
        : null,
      error,
    });
    return NextResponse.json(
      {
        message: "ثبت پرداخت به خطای موقت خورد. دوباره تلاش کن؛ اگر ادامه داشت، کد پیگیری را برای پشتیبانی بفرست.",
        requestId,
      },
      { status: 500 },
    );
  }

  const paymentSucceeded = payment.status === PaymentStatus.success;
  const notificationTasks = isWalletTopup ? [dbCreateNotification({
    userId,
    type: "wallet_topup",
    title: paymentSucceeded ? "کیف پول شارژ شد" : "شارژ کیف پول ناموفق بود",
    body: `${amount.toLocaleString("fa-IR")} تومان ${paymentSucceeded ? "به موجودی نقدی کیف پول اضافه شد." : "به کیف پول اضافه نشد."}`,
    entityType: entityKind,
    entitySlug,
    targetHref: "/me?view=wallet",
  })] : [];
  if (paymentSucceeded && entityOwnerId && entityOwnerId !== userId) {
    notificationTasks.push(dbCreateNotification({
      userId: entityOwnerId,
      type: "payment_demo",
      title: "همراهی جدید ثبت شد",
      body: `${entityName ?? title} — وضعیت پرداخت و همراهی به‌روزرسانی شد.`,
      entityType: entityKind,
      entitySlug,
      targetHref: entitySlug ? `/${entityKind === "campaign" ? "hamrahi" : "needs"}/${encodeURIComponent(entitySlug)}` : receiptHref(payment.status, payment.orderCode),
    }));
  }
  // شکست اعلان نباید نتیجه پرداخت ثبت‌شده و قابل تکرار را به خطای ۵۰۰ تبدیل کند.
  await Promise.allSettled(notificationTasks);

  return NextResponse.json({ ok: true, demo: sandboxGateway, orderCode: payment.orderCode, status: payment.status, redirectTo: manualTransferId ? `/payment/card-to-card/${encodeURIComponent(manualTransferId)}` : receiptHref(payment.status, payment.orderCode) });

  });
}
