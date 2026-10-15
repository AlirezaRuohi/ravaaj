import { BillingCycle, PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { readPlusV2PurchaseQuote, verifyPlusV2Purchase } from "./plus-v2-billing-policy";

export type PlusV2FulfillmentResult = {
  subscriptionId: string;
  duplicate: boolean;
  periodStart: Date;
  periodEnd: Date;
};

export class PlusV2BillingError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "PlusV2BillingError";
  }
}

/**
 * Internal-only finalizer. It cannot be called by users or a public route.
 * A provider-verified, non-mock payment and an approved DB price are both required.
 * The switch remains disabled until live gateways, migrations and release gates are verified.
 */
export async function fulfillPlusV2VerifiedPayment(input: { paymentId: string }): Promise<PlusV2FulfillmentResult> {
  if (process.env.RAWAG_PLUS_V2_FULFILLMENT_ENABLED !== "true") {
    throw new PlusV2BillingError("PLUS_V2_FULFILLMENT_DISABLED");
  }
  if (!input.paymentId) throw new PlusV2BillingError("INVALID_PAYMENT_ID");
  return prisma.$transaction(async (tx) => {
    // Serialize duplicate callbacks for the same payment and rely on exclusion
    // constraints + serializable isolation for conflicting account/workspace rows.
    const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "payments" WHERE "id" = ${input.paymentId} FOR UPDATE`;
    if (locked.length !== 1) throw new PlusV2BillingError("PAYMENT_NOT_FOUND");

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: input.paymentId },
      select: {
        id: true, userId: true, billingWorkspaceId: true, orderCode: true,
        status: true, method: true, purpose: true, mock: true, gatewayRef: true,
        verifiedAt: true, refundedAt: true, amount: true, currency: true, metadata: true,
        gateway: { select: { provider: true, mode: true, active: true } },
      },
    });
    if (payment.status !== PaymentStatus.success || !payment.verifiedAt
      || payment.mock || payment.method !== PaymentMethod.gateway
      || payment.purpose !== PaymentPurpose.subscription_payment
      || !payment.gatewayRef?.trim() || payment.refundedAt
      || !payment.gateway || !payment.gateway.active || payment.gateway.mode !== "live"
      || payment.gateway.provider === "demo") {
      throw new PlusV2BillingError("PAYMENT_NOT_VERIFIED");
    }
    const quote = readPlusV2PurchaseQuote(payment.metadata);
    if (!quote || payment.userId !== quote.ownerUserId
      || payment.billingWorkspaceId !== quote.billingWorkspaceId
      || payment.amount !== quote.amount || payment.currency !== quote.currency) {
      throw new PlusV2BillingError("PAYMENT_QUOTE_MISMATCH");
    }
    const already = await tx.plusV2Subscription.findUnique({ where: { sourcePaymentId: payment.id } });
    if (already) {
      if (already.ownerUserId !== quote.ownerUserId || already.planKey !== quote.planKey
        || already.workspaceId !== quote.workspaceId) throw new PlusV2BillingError("PAYMENT_DUPLICATE_SCOPE_MISMATCH");
      return { subscriptionId: already.id, duplicate: true,
        periodStart: already.currentPeriodStart, periodEnd: already.currentPeriodEnd };
    }
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-subscription:${quote.billingWorkspaceId}`}))`;
    const [membership, price, legacy, existing, olderPaymentLink] = await Promise.all([
      tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: quote.billingWorkspaceId, userId: quote.ownerUserId } },
        include: { workspace: { select: { status: true } } },
      }),
      tx.plusV2Price.findUnique({ where: { planKey_termMonths: { planKey: quote.planKey, termMonths: quote.termMonths } } }),
      tx.subscription.findMany({
        where: { workspaceId: quote.billingWorkspaceId, plan: { key: "pro" },
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodEnd: { gt: payment.verifiedAt },
        },
        select: { workspaceId: true, status: true, currentPeriodStart: true, currentPeriodEnd: true },
      }),
      tx.plusV2Subscription.findMany({
        where: { status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          OR: [{ ownerUserId: quote.ownerUserId }, ...(quote.workspaceId ? [{ workspaceId: quote.workspaceId }] : [])] },
        select: {
          id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
          billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
        },
      }),
      tx.subscriptionPayment.findUnique({ where: { paymentId: payment.id }, select: { id: true } }),
    ]);
    if (!membership || membership.status !== "active"
      || membership.workspace.status !== "active" || !canManageWorkspaceFinance(membership.role)) {
      throw new PlusV2BillingError("WORKSPACE_FINANCE_FORBIDDEN");
    }
    if (olderPaymentLink) throw new PlusV2BillingError("PAYMENT_ALREADY_USED_BY_LEGACY");
    const policy = verifyPlusV2Purchase({
      quote,
      price: price ? { planKey: price.planKey as typeof quote.planKey,
        termMonths: quote.termMonths, amount: price.amount, currency: price.currency as "IRT",
        priceVersion: price.priceVersion, approvedAt: price.approvedAt ?? new Date(NaN), active: price.active } : null,
      periodStart: payment.verifiedAt, legacyPro: legacy, existingV2: existing,
    });
    if (!policy.ok) throw new PlusV2BillingError(policy.reason);
    const result = await tx.plusV2Subscription.create({
      data: {
        ownerUserId: quote.ownerUserId, workspaceId: quote.workspaceId, planKey: quote.planKey,
        status: SubscriptionStatus.active,
        billingCycle: quote.termMonths === 12 ? BillingCycle.yearly : BillingCycle.monthly,
        currentPeriodStart: payment.verifiedAt, currentPeriodEnd: policy.periodEnd,
        sourcePaymentId: payment.id, accessSource: "paid", cancelAtPeriodEnd: false,
        metadata: {
          termMonths: quote.termMonths,
          priceVersion: quote.priceVersion,
          priceAmount: quote.amount,
          currency: quote.currency,
          paymentOrderCode: payment.orderCode,
        },
      },
    });
    await tx.plusV2SubscriptionAudit.create({
      data: {
        subscriptionId: result.id, actorUserId: quote.ownerUserId, paymentId: payment.id,
        eventType: "verified_purchase_activated",
        metadata: { termMonths: quote.termMonths, priceVersion: quote.priceVersion },
      },
    });
    return { subscriptionId: result.id, duplicate: false,
      periodStart: result.currentPeriodStart, periodEnd: result.currentPeriodEnd };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

/** Cancellation is effective only at the paid period end: no early access/data deletion. */
export async function schedulePlusV2Cancellation(input: {
  subscriptionId: string; actorUserId: string;
}) {
  if (!input.subscriptionId || !input.actorUserId) throw new PlusV2BillingError("INVALID_CANCELLATION");
  return prisma.$transaction(async (tx) => {
    const sub = await tx.plusV2Subscription.findUnique({ where: { id: input.subscriptionId } });
    if (!sub || sub.ownerUserId !== input.actorUserId) throw new PlusV2BillingError("SUBSCRIPTION_NOT_OWNED");
    if (sub.status !== SubscriptionStatus.active && sub.status !== SubscriptionStatus.trialing) {
      throw new PlusV2BillingError("SUBSCRIPTION_NOT_ACTIVE");
    }
    if (sub.currentPeriodStart > new Date() || sub.currentPeriodEnd <= new Date()) {
      throw new PlusV2BillingError("SUBSCRIPTION_PERIOD_INACTIVE");
    }
    if (sub.cancelAtPeriodEnd) return { changed: false, cancelAt: sub.currentPeriodEnd };
    const updated = await tx.plusV2Subscription.updateMany({
      where: { id: sub.id, cancelAtPeriodEnd: false, status: sub.status },
      data: { cancelAtPeriodEnd: true },
    });
    if (updated.count !== 1) throw new PlusV2BillingError("SUBSCRIPTION_CHANGED_RETRY");
    await tx.plusV2SubscriptionAudit.create({
      data: { subscriptionId: sub.id, actorUserId: input.actorUserId,
        eventType: "cancel_at_period_end_requested" },
    });
    return { changed: true, cancelAt: sub.currentPeriodEnd };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

/**
 * Called only after the trusted gateway refund/reconciliation flow has
 * durably marked a payment 'refunded'. Never manufactures a refund itself.
 */
export async function revokePlusV2AfterVerifiedRefund(input: { paymentId: string; actorUserId: string | null }) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: input.paymentId }, select: { status: true, refundedAt: true },
    });
    if (payment?.status !== PaymentStatus.refunded || !payment.refundedAt) {
      throw new PlusV2BillingError("REFUND_NOT_VERIFIED");
    }
    const sub = await tx.plusV2Subscription.findUnique({ where: { sourcePaymentId: input.paymentId } });
    if (!sub) throw new PlusV2BillingError("SUBSCRIPTION_NOT_FOUND");
    if (sub.status === SubscriptionStatus.canceled) return { subscriptionId: sub.id, duplicate: true };
    const changed = await tx.plusV2Subscription.updateMany({
      where: { id: sub.id, status: sub.status },
      data: { status: SubscriptionStatus.canceled, cancelAtPeriodEnd: false },
    });
    if (changed.count !== 1) throw new PlusV2BillingError("SUBSCRIPTION_CHANGED_RETRY");
    await tx.plusV2SubscriptionAudit.create({
      data: { subscriptionId: sub.id, actorUserId: input.actorUserId,
        paymentId: input.paymentId, eventType: "verified_refund_access_revoked" },
    });
    return { subscriptionId: sub.id, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
