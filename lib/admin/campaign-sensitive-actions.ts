import { PaymentStatus, Prisma } from "@prisma/client";
import type { AdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { reconcileCampaignFinancials, refundCampaignPaymentsAndReconcile } from "@/lib/payments/reconciliation";
import { dbCreateNotification } from "@/lib/data/notifications";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { campaignStopRequiredPermissions, normalizeCampaignStopFinancialDecision } from "@/lib/admin/campaign-stop-policy";
import { creatorSettlementAccount, isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import { campaignPaymentsOnPublishEnabled } from "@/lib/campaign-publication";

export type AdminRequestContext = {
  ipAddress?: string;
  userAgent?: string;
};

function jsonObject(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export async function executeCampaignSettlementProcess(input: {
  id: string;
  status: "processing" | "settled" | "rejected";
  reference?: string;
  admin: AdminSession;
  context?: AdminRequestContext;
  approvalId?: string;
}) {
  if (!["processing", "settled", "rejected"].includes(input.status)) {
    return { ok: false as const, status: 400, error: "وضعیت تسویه نامعتبر است." };
  }
  if (!hasEveryPermission(input.admin, ["settlements.pay"])) {
    return { ok: false as const, status: 403, error: "مجوز پرداخت تسویه را نداری." };
  }
  const reference = String(input.reference ?? "").trim().slice(0, 240);
  if (input.status === "settled" && reference.length < 4) {
    return { ok: false as const, status: 400, error: "برای ثبت تسویه نهایی، شماره پیگیری یا مرجع پرداخت لازم است." };
  }

  const now = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    const settlementLookup = await tx.campaignSettlement.findUnique({
      where: { id: input.id },
      select: { campaignId: true },
    });
    if (!settlementLookup) return { ok: false as const, status: 404, error: "تسویه پیدا نشد." };
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${settlementLookup.campaignId}`}))`;
    await reconcileCampaignFinancials(tx, settlementLookup.campaignId);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-settlement:${input.id}`}))`;
    const settlement = await tx.campaignSettlement.findUnique({
      where: { id: input.id },
      select: {
        id: true,
        campaignId: true,
        status: true,
        metadata: true,
        grossAmount: true,
        feeAmount: true,
        netAmount: true,
        shippingAmount: true,
        payoutAmount: true,
        paidAmount: true,
        recoveryAmount: true,
        campaign: {
          select: {
            creatorId: true,
            creator: { select: { name: true, creator: { select: { metadata: true } } } },
          },
        },
      },
    });
    if (!settlement) return { ok: false as const, status: 404, error: "تسویه پیدا نشد." };
    if (!isCreatorSettlementVerified(settlement.campaign.creator?.creator?.metadata)) {
      return { ok: false as const, status: 409, error: "حساب تسویه سازنده تأیید نشده است؛ پرداخت تسویه مجاز نیست." };
    }
    const creatorMetadata = jsonObject(settlement.campaign.creator?.creator?.metadata);
    const settlementAccount = creatorSettlementAccount(creatorMetadata);
    const destinationAccountHolder = String(creatorMetadata.settlementAccountHolderName ?? settlement.campaign.creator?.name ?? "").trim();
    if (input.status === "settled" && destinationAccountHolder.length < 3) {
      return { ok: false as const, status: 409, error: "نام صاحب حساب تسویه کامل نیست؛ سازنده باید اطلاعات حساب را اصلاح کند." };
    }
    if (!["eligible", "processing"].includes(settlement.status)) {
      return { ok: false as const, status: 409, error: "این تسویه آماده پردازش نیست." };
    }
    if (input.status === "processing" && settlement.status === "processing") {
      return { ok: true as const, idempotent: true as const, settlement, beforeStatus: settlement.status };
    }

    const changed = await tx.campaignSettlement.updateMany({
      where: { id: settlement.id, status: settlement.status },
      data: {
        status: input.status,
        processedAt: now,
        settledAt: input.status === "settled" ? now : null,
        ...(input.status === "settled" ? {
          paidAmount: settlement.payoutAmount,
          recoveryAmount: 0,
          destinationIban: settlementAccount.iban,
          destinationAccountHolder,
          payoutReference: reference,
          paidByAdminId: input.admin.adminId,
        } : {}),
        metadata: {
          ...jsonObject(settlement.metadata),
          reference: reference || null,
          destinationIban: input.status === "settled" ? settlementAccount.iban : null,
          destinationAccountHolder: input.status === "settled" ? destinationAccountHolder : null,
          processedByAdminId: input.admin.adminId,
          approvalId: input.approvalId ?? null,
        },
      },
    });
    if (changed.count !== 1) {
      return { ok: false as const, status: 409, error: "این تسویه هم‌زمان توسط ادمین دیگری تغییر کرد." };
    }
    await tx.campaign.update({
      where: { id: settlement.campaignId },
      data: { fundStatus: input.status === "settled" ? "settled" : input.status },
    });
    await appendAdminAudit(tx, {
      actorAdminId: input.admin.adminId,
      actorEmail: input.admin.email,
      ipAddress: input.context?.ipAddress,
      userAgent: input.context?.userAgent,
    }, {
      actionType: "campaign_settlement_process",
      targetEntity: "settlements",
      targetId: input.id,
      before: { status: settlement.status },
      after: {
        status: input.status,
        reference: reference || null,
        approvalId: input.approvalId,
        contributionGrossAmount: settlement.grossAmount,
        platformFeeAmount: settlement.feeAmount,
        creatorFundingNetAmount: settlement.netAmount,
        shippingReimbursementAmount: settlement.shippingAmount,
        payoutAmount: settlement.payoutAmount,
        paidAmount: input.status === "settled" ? settlement.payoutAmount : settlement.paidAmount,
        recoveryAmount: input.status === "settled" ? 0 : settlement.recoveryAmount,
        destinationIban: input.status === "settled" ? settlementAccount.iban : null,
        destinationAccountHolder: input.status === "settled" ? destinationAccountHolder : null,
      },
      reason: "پردازش تسویه همراهی",
    });
    return { ok: true as const, idempotent: false as const, settlement, beforeStatus: settlement.status };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (!outcome.ok) return outcome;
  return { ok: true as const, settlementId: outcome.settlement.id, status: input.status };
}

export async function executeCampaignStopReview(input: {
  id: string;
  decision: "approve" | "reject";
  adminNote?: string;
  refundDecision?: string;
  admin: AdminSession;
  context?: AdminRequestContext;
  approvalId?: string;
}) {
  if (!["approve", "reject"].includes(input.decision)) {
    return { ok: false as const, status: 400, error: "تصمیم بررسی توقف معتبر نیست." };
  }
  const refundDecision = normalizeCampaignStopFinancialDecision(input);
  if (!refundDecision) {
    return { ok: false as const, status: 400, error: "برای تأیید توقف باید تصمیم مالی نهایی مشخص شود." };
  }

  const requiredPermissions = campaignStopRequiredPermissions({ decision: input.decision, refundDecision });
  if (!hasEveryPermission(input.admin, requiredPermissions)) {
    return { ok: false as const, status: 403, error: "مجوز لازم برای اجرای این تصمیم مالی را نداری." };
  }

  const now = new Date();
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-stop-review:${input.id}`}))`;
    const stopRequest = await tx.campaignStopRequest.findUnique({
      where: { id: input.id },
      include: { campaign: true },
    });
    if (!stopRequest) return { ok: false as const, status: 404, error: "درخواست پیدا نشد." };
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${stopRequest.campaignId}`}))`;
    if (stopRequest.status !== "pending") {
      return { ok: false as const, status: 409, error: "این درخواست قبلاً بررسی شده است." };
    }

    const claimed = await tx.campaignStopRequest.updateMany({
      where: { id: input.id, status: "pending" },
      data: {
        status: input.decision === "approve" ? "approved" : "rejected",
        refundDecision,
        adminNote: String(input.adminNote ?? "").trim().slice(0, 1200) || null,
        reviewedAt: now,
      },
    });
    if (claimed.count !== 1) {
      return { ok: false as const, status: 409, error: "این درخواست هم‌زمان توسط ادمین دیگری بررسی شد." };
    }

    if (input.decision === "reject") {
      const previousLifecycleStatus = ["active", "paused"].includes(stopRequest.previousLifecycleStatus ?? "")
        ? stopRequest.previousLifecycleStatus!
        : "paused";
      const campaignMetadata = jsonObject(stopRequest.campaign.metadata);
      const creator = stopRequest.campaign.creatorId
        ? await tx.creator.findUnique({ where: { userId: stopRequest.campaign.creatorId }, select: { metadata: true } })
        : null;
      const settlementVerified = isCreatorSettlementVerified(creator?.metadata);
      const paymentPreference = campaignPaymentsOnPublishEnabled(campaignMetadata);
      const adminPaused = campaignMetadata.paymentPausedByAdmin === true;
      const previousPaymentEnabled = previousLifecycleStatus === "active"
        ? Boolean(
            stopRequest.previousPaymentEnabled
            && (!stopRequest.campaign.endAt || stopRequest.campaign.endAt > now)
            && settlementVerified
            && paymentPreference
            && !adminPaused
          )
        : false;
      const nextMetadata = { ...campaignMetadata };
      if (previousLifecycleStatus === "active" && stopRequest.previousPaymentEnabled && !settlementVerified) {
        nextMetadata.paymentBlockedBySettlement = true;
        nextMetadata.paymentBlockedReason = "settlement_account_pending";
        nextMetadata.paymentBlockedAt = now.toISOString();
      } else if (settlementVerified) {
        delete nextMetadata.paymentBlockedBySettlement;
        if (nextMetadata.paymentBlockedReason === "settlement_account_pending" || nextMetadata.paymentBlockedReason === "settlement_account_rejected") {
          delete nextMetadata.paymentBlockedReason;
        }
        delete nextMetadata.paymentBlockedAt;
      }
      await tx.campaign.update({
        where: { id: stopRequest.campaignId },
        data: {
          lifecycleStatus: previousLifecycleStatus,
          paymentEnabled: previousPaymentEnabled,
          metadata: nextMetadata as Prisma.InputJsonValue,
        },
      });
      await appendAdminAudit(tx, {
        actorAdminId: input.admin.adminId, actorEmail: input.admin.email,
        ipAddress: input.context?.ipAddress, userAgent: input.context?.userAgent,
      }, {
        actionType: "campaign_stop_review", targetEntity: "campaignStopRequests", targetId: input.id,
        before: { status: "pending" },
        after: { decision: input.decision, refundDecision, approvalId: input.approvalId, restoredLifecycleStatus: previousLifecycleStatus },
        reason: input.adminNote ?? "بررسی درخواست توقف همراهی",
      });
      return {
        ok: true as const,
        stopRequest,
        pendingExternalRefunds: 0,
        supporterUserIds: [] as Array<string | null>,
        restoredLifecycleStatus: previousLifecycleStatus,
      };
    }

    const payments = await tx.payment.findMany({
      where: { campaignId: stopRequest.campaignId, status: PaymentStatus.success },
      select: { id: true, amount: true, userId: true },
    });
    if (refundDecision === "refund_all") {
      await tx.campaign.update({
        where: { id: stopRequest.campaignId },
        data: {
          lifecycleStatus: "failed",
          paymentEnabled: false,
          endedAt: now,
          failedAt: now,
          fundStatus: "refunding",
        },
      });
      const refunded = await refundCampaignPaymentsAndReconcile(tx, stopRequest.campaignId, {
        reason: "campaign_stopped_by_creator",
        orderNote: "بازپرداخت آزمایشی پس از تأیید توقف همراهی",
      });
      const settlement = await tx.campaignSettlement.findUnique({
        where: { campaignId: stopRequest.campaignId },
        select: { metadata: true },
      });
      await tx.campaignSettlement.update({
        where: { campaignId: stopRequest.campaignId },
        data: {
          metadata: {
            ...jsonObject(settlement?.metadata),
            approvalId: input.approvalId ?? null,
            pendingExternalRefunds: refunded.pendingExternalRefunds,
          },
        },
      });
      await appendAdminAudit(tx, {
        actorAdminId: input.admin.adminId, actorEmail: input.admin.email,
        ipAddress: input.context?.ipAddress, userAgent: input.context?.userAgent,
      }, {
        actionType: "campaign_stop_review", targetEntity: "campaignStopRequests", targetId: input.id,
        before: { status: "pending" },
        after: { decision: input.decision, refundDecision, approvalId: input.approvalId, pendingExternalRefunds: refunded.pendingExternalRefunds },
        reason: input.adminNote ?? "بررسی درخواست توقف همراهی",
      });
      return {
        ok: true as const,
        stopRequest,
        pendingExternalRefunds: refunded.pendingExternalRefunds,
        supporterUserIds: refunded.supporterUserIds,
        restoredLifecycleStatus: null,
      };
    }

    if (refundDecision === "settle_collected") {
      await tx.campaign.update({
        where: { id: stopRequest.campaignId },
        data: {
          lifecycleStatus: "ended",
          paymentEnabled: false,
          endedAt: now,
          failedAt: null,
        },
      });
      await reconcileCampaignFinancials(tx, stopRequest.campaignId);
      const settlement = await tx.campaignSettlement.findUnique({
        where: { campaignId: stopRequest.campaignId },
        select: { metadata: true },
      });
      await tx.campaignSettlement.update({
        where: { campaignId: stopRequest.campaignId },
        data: {
          metadata: {
            ...jsonObject(settlement?.metadata),
            approvalId: input.approvalId ?? null,
          },
        },
      });
      await appendAdminAudit(tx, {
        actorAdminId: input.admin.adminId, actorEmail: input.admin.email,
        ipAddress: input.context?.ipAddress, userAgent: input.context?.userAgent,
      }, {
        actionType: "campaign_stop_review", targetEntity: "campaignStopRequests", targetId: input.id,
        before: { status: "pending" },
        after: { decision: input.decision, refundDecision, approvalId: input.approvalId },
        reason: input.adminNote ?? "بررسی درخواست توقف همراهی",
      });
      return {
        ok: true as const,
        stopRequest,
        pendingExternalRefunds: 0,
        supporterUserIds: payments.map((payment) => payment.userId),
        restoredLifecycleStatus: null,
      };
    }

    // Exhaustive safety net. No unknown financial decision may fall through to settlement.
    return { ok: false as const, status: 400, error: "تصمیم مالی ناشناخته است." };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (!outcome.ok) return outcome;
  const stopRequest = outcome.stopRequest;
  const supporterIds = outcome.supporterUserIds.length
    ? outcome.supporterUserIds
    : (await prisma.payment.findMany({
        where: { campaignId: stopRequest.campaignId, userId: { not: null } },
        distinct: ["userId"],
        select: { userId: true },
      })).map((row) => row.userId);

  const restoredLabel = outcome.restoredLifecycleStatus === "paused" ? "متوقف ماند" : "دوباره فعال شد";
  await Promise.allSettled(supporterIds.flatMap((supporterId) => supporterId ? [dbCreateNotification({
    userId: supporterId,
    type: "campaign_stop_reviewed",
    title: input.decision === "reject"
      ? `همراهی ${restoredLabel}`
      : refundDecision === "refund_all"
        ? "وضعیت بازپرداخت همراهی به‌روزرسانی شد"
        : "همراهی پایان یافت",
    body: outcome.pendingExternalRefunds > 0
      ? `${stopRequest.campaign.title} — پرداخت‌های بیرونی پس از بازپرداخت واقعی جداگانه ثبت می‌شوند.`
      : stopRequest.campaign.title,
    entityType: "campaign",
    entitySlug: stopRequest.campaign.slug,
    targetHref: `/hamrahi/${encodeURIComponent(stopRequest.campaign.slug)}`,
    dedupeKey: `campaign-stop-review:${stopRequest.id}:${input.decision}:${refundDecision}:${supporterId}`,
  })] : []));

  return { ok: true as const, requestId: input.id, decision: input.decision, refundDecision };
}
