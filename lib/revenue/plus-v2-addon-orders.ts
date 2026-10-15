import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { isEffectiveV2Subscription, plusV2MonthlyQuotaWindow, type PlusV2SubscriptionSnapshot } from "./plus-v2-access";
import { getPlusV2Plan, type PlusV2PlanKey } from "./plus-v2-contract";
import { plusV2AddUtcMonths } from "./plus-v2-billing-policy";
import { isAddonCode, addonRule, additionalAddonNeeded, addonSalesEnabled, addonFulfillmentEnabled, type AddonCode } from "./plus-v2-addon-policy";

export class PlusV2AddonError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) { super(message); this.name = "PlusV2AddonError"; }
}
type PriceKey = { code: string; termMonths: number; units: number };
export const addonsUserFacingAvailable = () => false;
export async function hasActiveAddonAccess(userId: string, code: AddonCode, workspaceId: string | null = null) {
  if (!addonFulfillmentEnabled()) return false;
  const now = new Date();
  const row = await prisma.plusV2AddonOrder.findFirst({
    where: { ownerUserId: userId, workspaceId, code, status: "active", remainingUnits: { gt: 0 },
      startsAt: { lte: now }, expiresAt: { gt: now },
      payment: { is: { status: PaymentStatus.success, verifiedAt: { not: null },
        gatewayRef: { not: null }, refundedAt: null, mock: false,
        method: PaymentMethod.gateway, purpose: PaymentPurpose.addon_purchase,
        gateway: { is: { mode: "live", active: true } } } } },
    select: { id: true },
  });
  return Boolean(row);
}

export const addonCheckoutModes = {
  quote: "read_only" as const,
  provider: "not_connected" as const,
  activation: "verified_gateway_only" as const,
};

function ensureCode(code: unknown): AddonCode {
  if (!isAddonCode(code)) throw new PlusV2AddonError("UNKNOWN_ADDON", "این خدمت در فروشگاه وجود ندارد.");
  return code;
}
export function validAddonPrice(value: { amount: number; currency: string; active: boolean; approvedAt: Date | null; priceVersion: number } | null) {
  return Boolean(value && value.active && value.approvedAt && Number.isFinite(value.approvedAt.getTime())
    && value.currency === "IRT" && Number.isSafeInteger(value.amount) && value.amount > 0
    && Number.isSafeInteger(value.priceVersion) && value.priceVersion > 0);
}
function monthSize(value: unknown) {
  if (value === 1 || value === 3 || value === 6 || value === 12) return value;
  throw new PlusV2AddonError("INVALID_TERM", "دوره انتخاب‌شده معتبر نیست.");
}
function unitsSize(value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= 2048) return value;
  throw new PlusV2AddonError("INVALID_UNITS", "تعداد انتخاب‌شده معتبر نیست.");
}

type ScopeContext = {
  userId: string; billingWorkspaceId: string; workspaceId: string | null; accountPlan: PlusV2PlanKey;
  workspacePlan: PlusV2PlanKey; grantWindow: { start: Date; end: Date } | null; grantSubscriptionId: string | null;
};
async function scopeContext(userId: string, billingWorkspaceId: string, code: AddonCode, now: Date): Promise<ScopeContext> {
  const membership = await getWorkspaceMembership(userId, billingWorkspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active")
    throw new PlusV2AddonError("WORKSPACE_FORBIDDEN", "این فضای کاری در دسترس نیست.", 403);
  if (addonRule(code).scope === "workspace" && !canManageWorkspaceFinance(membership.role))
    throw new PlusV2AddonError("FINANCE_PERMISSION", "فقط مدیر مالی فضای کاری مجاز به بررسی خرید است.", 403);
  const rows = await prisma.plusV2Subscription.findMany({ where: {
    OR: [{ ownerUserId: userId }, { workspaceId: billingWorkspaceId }],
    status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
    currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
  }, select: {
    id: true, ownerUserId: true, workspaceId: true, planKey: true,
    status: true, billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
  } });
  const valid = (rows as PlusV2SubscriptionSnapshot[]).filter(r => isEffectiveV2Subscription(r, now));
  const personal = valid.filter(r => r.ownerUserId === userId && (r.planKey === "discover" || r.planKey === "peak"
    || (r.planKey === "growth" && r.workspaceId === billingWorkspaceId)));
  const managed = valid.filter(r => r.workspaceId === billingWorkspaceId && (r.planKey === "growth" || r.planKey === "peak"));
  const personalPlan = personal.some(r => r.planKey === "peak") ? "peak"
    : personal.some(r => r.planKey === "discover") ? "discover"
      : personal.some(r => r.planKey === "growth") ? "growth" : "free";
  const managedGrant = managed.find(r => r.planKey === "peak") ?? managed.find(r => r.planKey === "growth");
  const workspacePlan = (managedGrant?.planKey ?? "free") as PlusV2PlanKey;
  const grantWindow = managedGrant ? (code === "followers-campaign"
    ? plusV2MonthlyQuotaWindow(managedGrant, now)
    : { start: managedGrant.currentPeriodStart, end: managedGrant.currentPeriodEnd }) : null;
  return { userId, billingWorkspaceId, workspaceId: addonRule(code).scope === "workspace" ? billingWorkspaceId : null,
    accountPlan: personalPlan, workspacePlan, grantWindow, grantSubscriptionId: managedGrant?.id ?? null };
}
async function usageForIncluded(code: AddonCode, scope: ScopeContext, now: Date) {
  if (code === "extra-member") {
    const [members, invitations] = await Promise.all([
      prisma.workspaceMember.count({ where: { workspaceId: scope.billingWorkspaceId, status: "active" } }),
      prisma.workspaceInvite.count({ where: { workspaceId: scope.billingWorkspaceId,
        status: "pending", expiresAt: { gt: now } } }),
    ]);
    return members + invitations;
  }
  if (code === "extra-media-space") {
    const usage = await prisma.mediaAsset.aggregate({
      where: { workspaceId: scope.billingWorkspaceId, deletedAt: null },
      _sum: { size: true, variantBytes: true },
    });
    return Math.ceil(((usage._sum.size ?? 0) + (usage._sum.variantBytes ?? 0)) / (1024 * 1024));
  }
  const map: Partial<Record<AddonCode, string>> = {
    "content-boost": "boost", "linkedin-introduction": "linkedin",
    "article-with-link": "article", "followers-campaign": "followers",
    "launch-growth-review-session": "consultation",
  };
  const kind = map[code];
  if (kind && scope.grantWindow) {
    return prisma.plusV2GrowthRequest.count({ where: {
      workspaceId: scope.billingWorkspaceId, kind, subscriptionId: scope.grantSubscriptionId ?? undefined,
      status: { in: ["pending", "approved", "scheduled", "fulfilled"] },
      quotaStart: { gte: scope.grantWindow.start, lt: scope.grantWindow.end },
    } });
  }
  if (code === "product-selection-guide") {
    const sub = await prisma.plusV2Subscription.findFirst({
      where: { ownerUserId: scope.userId, planKey: { in: ["discover", "peak"] },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
      orderBy: { currentPeriodEnd: "desc" },
      select: { id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
        billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true },
    });
    const window = sub ? plusV2MonthlyQuotaWindow(sub as PlusV2SubscriptionSnapshot, now) : null;
    return window ? prisma.plusV2SelectionRequest.count({ where: { subscriptionId: sub!.id, windowStart: window.start } }) : 0;
  }
  return 0;
}
export async function addonStoreOverview(userId: string, billingWorkspaceId: string) {
  const member = await getWorkspaceMembership(userId, billingWorkspaceId);
  if (!member || member.status !== "active" || member.workspace.status !== "active")
    throw new PlusV2AddonError("WORKSPACE_FORBIDDEN", "فضای کاری معتبر نیست.", 403);
  const [prices, orders] = await Promise.all([
    prisma.plusV2AddonPrice.findMany({ where: { active: true, approvedAt: { not: null } },
      select: { code: true, termMonths: true, units: true, amount: true, currency: true }, take: 150 }),
    prisma.plusV2AddonOrder.findMany({ where: { ownerUserId: userId },
      orderBy: { createdAt: "desc" }, take: 60,
      select: { id: true, code: true, workspaceId: true, status: true, units: true, remainingUnits: true, priceAmount: true,
        currency: true, createdAt: true, startsAt: true, expiresAt: true, refundedAt: true, canceledAt: true,
        payment: { select: { status: true, verifiedAt: true, refundedAt: true, orderCode: true } },
        usages: { orderBy: { createdAt: "desc" }, take: 30,
          select: { id: true, units: true, reason: true, createdAt: true, resourceId: true } } } }),
  ]);
  return { enabled: addonSalesEnabled(), catalogAvailable: true, checkoutAvailable: false,
    prices: prices.filter(p => isAddonCode(p.code) && p.currency === "IRT"),
    orders: orders.filter(o => o.workspaceId === billingWorkspaceId || o.workspaceId === null) };
}
export async function addonReadOnlyQuote(input: { userId: string; billingWorkspaceId: string;
  code: unknown; termMonths: unknown; units: unknown }) {
  const code = ensureCode(input.code), termMonths = monthSize(input.termMonths), units = unitsSize(input.units);
  const now = new Date();
  const scope = await scopeContext(input.userId, input.billingWorkspaceId, code, now);
  const used = await usageForIncluded(code, scope, now);
  const plan = getPlusV2Plan(scope.workspacePlan)!;
  const allowance = additionalAddonNeeded({ code, accountPlan: scope.accountPlan, workspacePlan: plan.key,
    includedUsed: used, requestedUnits: units });
  const common = { checkoutAvailable: false as const, saleReady: false as const,
    code, termMonths, units, scope: addonRule(code).scope, allowance };
  if (!allowance.needed) {
    return { ...common, billableUnits: 0, amount: 0, currency: "IRT" as const,
      reason: allowance.reason };
  }
  const billableUnits = allowance.unitsToBuy;
  if (!Number.isSafeInteger(billableUnits) || billableUnits < 1)
    throw new PlusV2AddonError("INVALID_BILLABLE_UNITS", "تعداد واحد قابل پرداخت نامعتبر است.", 409);
  const priceKey: PriceKey = { code, termMonths, units: billableUnits };
  const price = await prisma.plusV2AddonPrice.findUnique({ where: { code_termMonths_units: priceKey } });
  if (!validAddonPrice(price))
    throw new PlusV2AddonError("PRICE_NOT_APPROVED",
      "برای تعداد واحد اضافه این خدمت هنوز قیمت تأییدشده ثبت نشده است.", 409);
  return { ...common, billableUnits, amount: price!.amount, currency: "IRT" as const,
    priceVersion: price!.priceVersion,
    reason: addonSalesEnabled() ? "PAYMENT_PROVIDER_NOT_CONNECTED" : "SALES_NOT_ENABLED" };
}

type AddonPaymentQuote = {
  code: AddonCode; ownerUserId: string; billingWorkspaceId: string; workspaceId: string | null;
  termMonths: number; units: number; amount: number; currency: "IRT"; priceVersion: number;
  idempotencyKey: string;
};
export function readAddonVerifiedQuote(value: unknown): AddonPaymentQuote | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const metadata = value as Record<string, unknown>;
  const data = metadata.plusV2AddonQuote;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const quote = data as Record<string, unknown>;
  if (!isAddonCode(quote.code) || typeof quote.ownerUserId !== "string" || !quote.ownerUserId
    || typeof quote.billingWorkspaceId !== "string" || !quote.billingWorkspaceId
    || typeof quote.idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{12,100}$/.test(quote.idempotencyKey)
    || quote.currency !== "IRT" || !Number.isSafeInteger(quote.amount) || (quote.amount as number) <= 0
    || !Number.isSafeInteger(quote.priceVersion) || (quote.priceVersion as number) <= 0) return null;
  const rule = addonRule(quote.code);
  if (rule.scope === "account" ? quote.workspaceId !== null : quote.workspaceId !== quote.billingWorkspaceId) return null;
  if (![1,3,6,12].includes(quote.termMonths as number) || !Number.isSafeInteger(quote.units)
    || (quote.units as number) < 1 || (quote.units as number) > 2048) return null;
  return quote as AddonPaymentQuote;
}
export async function fulfillVerifiedAddonPayment(input: { paymentId: string }) {
  if (!addonFulfillmentEnabled())
    throw new PlusV2AddonError("ADDON_FULFILLMENT_DISABLED", "ثبت خرید هنوز فعال نشده است.", 409);
  return prisma.$transaction(async tx => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "payments" WHERE "id" = ${input.paymentId} FOR UPDATE`;
    if (locked.length !== 1) throw new PlusV2AddonError("PAYMENT_MISSING", "پرداخت معتبر نیست.", 404);
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: input.paymentId }, include: { gateway: true } });
    if (payment.status !== PaymentStatus.success || !payment.verifiedAt || payment.refundedAt ||
      payment.method !== PaymentMethod.gateway || payment.purpose !== PaymentPurpose.addon_purchase ||
      payment.mock || !payment.gatewayRef || !payment.gateway?.active || payment.gateway.mode !== "live" ||
      payment.gateway.provider === "demo")
      throw new PlusV2AddonError("UNVERIFIED_GATEWAY", "فقط پرداخت تأییدشده قابل ثبت است.", 409);
    const quote = readAddonVerifiedQuote(payment.metadata);
    if (!quote || quote.ownerUserId !== payment.userId || quote.billingWorkspaceId !== payment.billingWorkspaceId
      || quote.amount !== payment.amount || quote.currency !== payment.currency)
      throw new PlusV2AddonError("QUOTE_CHANGED", "اطلاعات سفارش و پرداخت یکسان نیست.", 409);
    const existing = await tx.plusV2AddonOrder.findUnique({ where: { paymentId: payment.id } });
    if (existing) {
      if (existing.idempotencyKey !== quote.idempotencyKey || existing.ownerUserId !== quote.ownerUserId ||
        existing.code !== quote.code) throw new PlusV2AddonError("PAYMENT_SCOPE_CHANGED", "شناسه پرداخت تکراری ناسازگار است.", 409);
      return { id: existing.id, duplicate: true };
    }
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`addon:${quote.ownerUserId}:${quote.billingWorkspaceId}`}))`;
    const keyAlreadyUsed = await tx.plusV2AddonOrder.findUnique({ where: { idempotencyKey: quote.idempotencyKey } });
    if (keyAlreadyUsed) throw new PlusV2AddonError("ORDER_KEY_USED", "شناسه سفارش قبلاً مصرف شده است.", 409);
    const price = await tx.plusV2AddonPrice.findUnique({ where: {
      code_termMonths_units: { code: quote.code, termMonths: quote.termMonths, units: quote.units },
    } });
    if (!validAddonPrice(price) || price!.amount !== quote.amount || price!.priceVersion !== quote.priceVersion)
      throw new PlusV2AddonError("PRICE_CHANGED", "قیمت سفارش دیگر معتبر نیست.", 409);
    const scope = await scopeContext(quote.ownerUserId, quote.billingWorkspaceId, quote.code, payment.verifiedAt);
    if (quote.workspaceId !== scope.workspaceId)
      throw new PlusV2AddonError("INVALID_SCOPE", "فضای کاری سفارش معتبر نیست.", 409);
    const used = await usageForIncluded(quote.code, scope, payment.verifiedAt);
    const allowance = additionalAddonNeeded({ code: quote.code, accountPlan: scope.accountPlan, workspacePlan: scope.workspacePlan,
      includedUsed: used, requestedUnits: quote.units });
    if (!allowance.needed) throw new PlusV2AddonError("INCLUDED_QUOTA_REMAINING",
      "این خدمت هنوز در سهمیه پلن وجود دارد و نباید دوباره خریداری شود.", 409);
    const order = await tx.plusV2AddonOrder.create({ data: {
      ownerUserId: quote.ownerUserId, billingWorkspaceId: quote.billingWorkspaceId, workspaceId: quote.workspaceId,
      code: quote.code, units: quote.units, remainingUnits: quote.units, termMonths: quote.termMonths,
      priceAmount: quote.amount, currency: quote.currency, priceVersion: quote.priceVersion,
      idempotencyKey: quote.idempotencyKey, paymentId: payment.id, status: "active",
      startsAt: payment.verifiedAt, expiresAt: plusV2AddUtcMonths(payment.verifiedAt, quote.termMonths),
    } });
    await tx.plusV2AddonAudit.create({ data: {
      orderId: order.id, actorUserId: quote.ownerUserId, eventType: "provider_verified_activation",
      details: { paymentId: payment.id, priceVersion: quote.priceVersion, units: quote.units },
    } });
    return { id: order.id, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 12000 });
}
export async function refundVerifiedAddonPayment(input: { paymentId: string; actorUserId: string | null }) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${input.paymentId} FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: input.paymentId },
      select: { status: true, refundedAt: true } });
    if (!payment || payment.status !== PaymentStatus.refunded || !payment.refundedAt)
      throw new PlusV2AddonError("REFUND_NOT_VERIFIED", "بازپرداخت تأییدشده وجود ندارد.", 409);
    const order = await tx.plusV2AddonOrder.findUnique({ where: { paymentId: input.paymentId } });
    if (!order) throw new PlusV2AddonError("ORDER_NOT_FOUND", "سفارش مرتبط پیدا نشد.", 404);
    if (order.status === "refunded") return { id: order.id, duplicate: true };
    await tx.plusV2AddonOrder.update({ where: { id: order.id },
      data: { status: "refunded", remainingUnits: 0, refundedAt: payment.refundedAt } });
    await tx.plusV2AddonAudit.create({ data: {
      orderId: order.id, actorUserId: input.actorUserId,
      eventType: "provider_verified_refund", details: { paymentId: input.paymentId },
    } });
    return { id: order.id, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export async function reservePurchasedAddonUsage(input: {
  userId: string; workspaceId: string | null; code: AddonCode; units: number;
  idempotencyKey: string; reason: string; resourceId?: string;
}) {
  if (!addonFulfillmentEnabled()) throw new PlusV2AddonError("ADDONS_DISABLED", "این امکان هنوز فعال نیست.", 409);
  unitsSize(input.units);
  if (typeof input.reason !== "string" || input.reason.trim().length < 3 || input.reason.length > 120)
    throw new PlusV2AddonError("INVALID_USAGE_REASON", "دلیل مصرف اعتبار معتبر نیست.");
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(input.idempotencyKey))
    throw new PlusV2AddonError("INVALID_KEY", "شناسه مصرف معتبر نیست.");
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`addon-usage:${input.userId}:${input.code}:${input.workspaceId ?? ""}`}))`;
    const now = new Date();
    const previous = await tx.plusV2AddonUsage.findFirst({ where: {
      idempotencyKey: input.idempotencyKey,
      order: { ownerUserId: input.userId, workspaceId: input.workspaceId, code: input.code },
    } });
    if (previous) return { orderId: previous.orderId, duplicate: true };
    const orders = await tx.plusV2AddonOrder.findMany({ where: {
      ownerUserId: input.userId, workspaceId: input.workspaceId, code: input.code,
      status: "active", remainingUnits: { gt: 0 },
      startsAt: { lte: now }, expiresAt: { gt: now },
      payment: { is: { status: PaymentStatus.success, verifiedAt: { not: null }, refundedAt: null,
        mock: false, method: PaymentMethod.gateway, purpose: PaymentPurpose.addon_purchase,
        gatewayRef: { not: null }, gateway: { is: { mode: "live", active: true } } } },
    }, orderBy: { expiresAt: "asc" }, take: 50 });
    const duplicate = await tx.plusV2AddonUsage.findFirst({ where: {
      orderId: { in: orders.map(o => o.id) }, idempotencyKey: input.idempotencyKey,
    } });
    if (duplicate) return { orderId: duplicate.orderId, duplicate: true };
    const order = orders.find(row => row.remainingUnits >= input.units);
    if (!order) throw new PlusV2AddonError("NO_ADDON_CAPACITY", "اعتبار کافی برای این خدمت وجود ندارد.", 409);
    await tx.plusV2AddonOrder.update({ where: { id: order.id },
      data: { remainingUnits: { decrement: input.units },
        ...(order.remainingUnits === input.units ? { status: "consumed" } : {}) },
    });
    await tx.plusV2AddonUsage.create({ data: {
      orderId: order.id, actorUserId: input.userId, idempotencyKey: input.idempotencyKey,
      units: input.units, reason: input.reason.slice(0, 120), resourceId: input.resourceId ?? null,
    } });
    await tx.plusV2AddonAudit.create({ data: {
      orderId: order.id, actorUserId: input.userId,
      eventType: "usage_reserved", details: { units: input.units, reason: input.reason },
    } });
    return { orderId: order.id, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
