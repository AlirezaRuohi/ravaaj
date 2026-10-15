import { NextResponse } from "next/server";
import { BillingCycle, PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse, getClientIp } from "@/lib/security/rate-limit";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { readPlusV2PurchaseQuote, verifyPlusV2Purchase } from "@/lib/revenue/plus-v2-billing-policy";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
async function financeAdmin() {
  const session = await getAdminSession();
  return session && hasPermission(session, "payments.update") ? session : null;
}
export async function GET() {
  const admin = await financeAdmin();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const rows = await prisma.payment.findMany({ where: {
    method: PaymentMethod.manual_card_to_card, purpose: PaymentPurpose.subscription_payment,
    status: { in: [PaymentStatus.pending_gateway, PaymentStatus.success, PaymentStatus.failed] },
  }, orderBy: { createdAt: "desc" }, take: 100,
  select: { id: true, orderCode: true, userId: true, billingWorkspaceId: true, amount: true, currency: true,
    status: true, createdAt: true, verifiedAt: true, metadata: true } });
  return json({ ok: true, requests: rows.filter(row => object(row.metadata).phase71 === true).map(row => {
    const meta = object(row.metadata);
    return { id: row.id, orderCode: row.orderCode, userId: row.userId,
      workspaceId: row.billingWorkspaceId, amount: row.amount, currency: row.currency,
      createdAt: row.createdAt, status: row.status, reviewedAt: row.verifiedAt,
      reviewStatus: meta.reviewStatus, submittedAt: meta.submittedAt,
      reference: meta.receiptReference,
      hasReceipt: typeof meta.receiptPath === "string",
      receiptUrl: typeof meta.receiptPath === "string" ? `/api/admin/manual-payments/receipt?paymentId=${encodeURIComponent(row.id)}` : null };
  }) });
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "BAD_ORIGIN" }, 403);
  const admin = await financeAdmin();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const limited = await consumeRateLimit({ namespace: "phase71-review", identifier: admin.adminId,
    limit: 25, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (raw.length > 1600) return json({ ok: false, code: "PAYLOAD_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const paymentId = body.paymentId, action = body.action, reason = body.reason, bankReference = body.bankReference;
  if (typeof paymentId !== "string" || paymentId.length > 120 ||
    (action !== "approve" && action !== "reject") ||
    typeof reason !== "string" || reason.trim().length < 8 || reason.length > 400 ||
    (action === "approve" && (typeof bankReference !== "string" || !/^[A-Za-z0-9-]{6,90}$/.test(bankReference))))
    return json({ ok: false, code: "INVALID_REVIEW" }, 400);

  let result: { subscriptionId?: string; state: string };
  try {
    result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "payments" WHERE "id" = ${paymentId} FOR UPDATE`;
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      const meta = object(payment?.metadata);
      if (!payment || payment.method !== PaymentMethod.manual_card_to_card ||
        payment.purpose !== PaymentPurpose.subscription_payment || payment.mock ||
        payment.status !== PaymentStatus.pending_gateway || meta.phase71 !== true ||
        meta.reviewStatus !== "pending_admin" || typeof meta.receiptPath !== "string" ||
        !meta.receiptPath.startsWith("phase71/receipts/") ||
        typeof meta.submittedAt !== "string" ||
        !Number.isFinite(Date.parse(meta.submittedAt)) ||
        Date.parse(meta.submittedAt) > payment.createdAt.getTime() + 15 * 60 * 1000 ||
        Date.parse(meta.submittedAt) < payment.createdAt.getTime() ||
        !payment.userId || !payment.billingWorkspaceId) throw new Error("PAYMENT_NOT_REVIEWABLE");
      if (action === "reject") {
        await tx.payment.update({ where: { id: payment.id }, data: {
          status: PaymentStatus.failed, failedAt: new Date(),
          metadata: { ...meta, reviewStatus: "rejected",
            reviewedByAdminId: admin.adminId, reviewReason: reason.trim(), reviewedAt: new Date().toISOString() } as Prisma.InputJsonValue,
        } });
        await appendAdminAudit(tx, { actorAdminId: admin.adminId, actorEmail: admin.email,
          ipAddress: getClientIp(request) }, { actionType: "manual_card_payment_rejected",
          targetEntity: "payments", targetId: payment.id, reason: reason.trim(),
          after: { status: "failed", reviewStatus: "rejected" } });
        return { state: "rejected" };
      }
      if (meta.amount !== payment.amount || payment.currency !== "IRT") throw new Error("AMOUNT_MISMATCH");
      const quote = readPlusV2PurchaseQuote(payment.metadata);
      if (!quote || quote.ownerUserId !== payment.userId ||
        quote.billingWorkspaceId !== payment.billingWorkspaceId || quote.amount !== payment.amount)
        throw new Error("INVALID_QUOTE");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-subscription:${payment.billingWorkspaceId}`}))`;
      const member = await tx.workspaceMember.findUnique({ where: {
        workspaceId_userId: { workspaceId: quote.billingWorkspaceId, userId: quote.ownerUserId },
      }, include: { workspace: { select: { status: true } } } });
      if (!member || member.status !== "active" || member.workspace.status !== "active" ||
        !canManageWorkspaceFinance(member.role)) throw new Error("MEMBERSHIP_CHANGED");
      const [approvedPrice, legacy, existing] = await Promise.all([
        tx.plusV2Price.findUnique({ where: {
          planKey_termMonths: { planKey: quote.planKey, termMonths: quote.termMonths },
        } }),

        tx.subscription.findMany({ where: {
          workspaceId: quote.billingWorkspaceId, plan: { key: "pro" },
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodEnd: { gt: new Date() },
        }, select: { workspaceId: true, status: true, currentPeriodStart: true, currentPeriodEnd: true } }),
        tx.plusV2Subscription.findMany({ where: {
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          OR: [{ ownerUserId: quote.ownerUserId }, ...(quote.workspaceId ? [{ workspaceId: quote.workspaceId }] : [])],
        }, select: { id: true, ownerUserId: true, workspaceId: true, planKey: true,
          status: true, billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true } }),
      ]);
      const bankTrace = String(bankReference).trim().toUpperCase();
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`manual-bank-reference:${bankTrace}`}))`;
      const usedBankReference = await tx.payment.findFirst({ where: {
        id: { not: payment.id }, method: PaymentMethod.manual_card_to_card,
        gatewayRef: `MANUAL-${bankTrace}`,
        status: { in: [PaymentStatus.success, PaymentStatus.refunded] },
      }, select: { id: true } });
      if (usedBankReference) throw new Error("BANK_REFERENCE_ALREADY_USED");
      const verifiedAt = new Date();
      const verified = verifyPlusV2Purchase({ quote, periodStart: verifiedAt, legacyPro: legacy,
        existingV2: existing,
        price: approvedPrice ? { planKey: quote.planKey, termMonths: quote.termMonths,
          amount: approvedPrice.amount, currency: approvedPrice.currency as "IRT",
          priceVersion: approvedPrice.priceVersion, active: approvedPrice.active,
          approvedAt: approvedPrice.approvedAt ?? new Date(NaN) } : null });
      if (!verified.ok) throw new Error(`ENTITLEMENT_${verified.reason}`);
      const subscription = await tx.plusV2Subscription.create({ data: {
        ownerUserId: quote.ownerUserId, workspaceId: quote.workspaceId, planKey: quote.planKey,
        status: SubscriptionStatus.active,
        billingCycle: quote.termMonths === 12 ? BillingCycle.yearly : BillingCycle.monthly,
        currentPeriodStart: verifiedAt, currentPeriodEnd: verified.periodEnd,
        sourcePaymentId: payment.id, accessSource: "paid", cancelAtPeriodEnd: false,
        metadata: { priceVersion: quote.priceVersion, priceAmount: quote.amount, currency: "IRT",
          termMonths: quote.termMonths, paymentMethod: "manual_card_to_card", approvedByAdminId: admin.adminId },
      } });
      await tx.payment.update({ where: { id: payment.id }, data: {
        status: PaymentStatus.success, verifiedAt,
        gatewayRef: `MANUAL-${bankTrace}`,
        metadata: { ...meta, reviewStatus: "approved", reviewedByAdminId: admin.adminId,
          reviewReason: reason.trim(), bankReference: bankTrace,
          reviewedAt: verifiedAt.toISOString() } as Prisma.InputJsonValue,
      } });
      await tx.plusV2SubscriptionAudit.create({ data: {
        subscriptionId: subscription.id, actorUserId: payment.userId,
        paymentId: payment.id, eventType: "manual_bank_verified_activation",
        metadata: { reviewAdminId: admin.adminId, priceVersion: quote.priceVersion },
      } });
      await appendAdminAudit(tx, { actorAdminId: admin.adminId, actorEmail: admin.email,
        ipAddress: getClientIp(request) }, { actionType: "manual_card_payment_approved",
        targetEntity: "payments", targetId: payment.id, reason: reason.trim(),
        after: { status: "success", subscriptionId: subscription.id, bankReference: bankTrace } });
      return { state: "approved", subscriptionId: subscription.id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 15000 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "REVIEW_FAILED";
    return json({ ok: false, code, message: "بررسی بانکی یا اعتبار اشتراک کامل نشد؛ تغییری ثبت نشده است." }, 409);
  }
  return json({ ok: true, ...result, message: result.state === "approved"
    ? "پس از تأیید دستی واریز بانکی، اشتراک فعال شد." : "رسید رد شد؛ هیچ اشتراکی فعال نشد." });
}
