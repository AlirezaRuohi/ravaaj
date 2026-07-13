import { PaymentStatus, Prisma } from "@prisma/client";
import type { AdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { calculateSettlement } from "@/lib/campaign-finance";
import { reconcileCampaignFinancials } from "@/lib/payments/reconciliation";
import { dbCreateNotification } from "@/lib/data/notifications";
import { writeAdminRecordAudit } from "@/lib/admin/store";

export type AdminRequestContext = {
  ipAddress?: string;
  userAgent?: string;
};

export async function executeCampaignSettlementProcess(input: {
  id: string;
  status: "processing" | "settled" | "rejected";
  reference?: string;
  admin: AdminSession;
  context?: AdminRequestContext;
  approvalId?: string;
}) {
  const settlement = await prisma.campaignSettlement.findUnique({
    where: { id: input.id },
    select: { id: true, campaignId: true, status: true, metadata: true },
  });
  if (!settlement) return { ok: false as const, status: 404, error: "تسویه پیدا نشد." };
  if (!["eligible", "processing"].includes(settlement.status)) return { ok: false as const, status: 409, error: "این تسویه آماده پردازش نیست." };
  if (input.status === "processing" && settlement.status === "processing") {
    return { ok: true as const, settlementId: settlement.id, status: settlement.status };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.campaignSettlement.update({
      where: { id: input.id },
      data: {
        status: input.status,
        processedAt: now,
        settledAt: input.status === "settled" ? now : null,
        metadata: {
          ...(settlement.metadata && typeof settlement.metadata === "object" && !Array.isArray(settlement.metadata) ? settlement.metadata as object : {}),
          reference: String(input.reference ?? "").trim() || null,
          processedByAdminId: input.admin.adminId,
          approvalId: input.approvalId ?? null,
        },
      },
    }),
    prisma.campaign.update({
      where: { id: settlement.campaignId },
      data: { fundStatus: input.status === "settled" ? "settled" : input.status },
    }),
  ]);

  await writeAdminRecordAudit(
    {
      actorAdminId: input.admin.adminId,
      actorEmail: input.admin.email,
      ipAddress: input.context?.ipAddress,
      userAgent: input.context?.userAgent,
    },
    {
      actionType: "campaign_settlement_process",
      targetEntity: "settlements",
      targetId: input.id,
      before: { status: settlement.status },
      after: { status: input.status, reference: input.reference, approvalId: input.approvalId },
      reason: "پردازش تسویه همراهی",
    },
  );
  return { ok: true as const, settlementId: settlement.id, status: input.status };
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
  const stopRequest = await prisma.campaignStopRequest.findUnique({ where: { id: input.id }, include: { campaign: true } });
  if (!stopRequest) return { ok: false as const, status: 404, error: "درخواست پیدا نشد." };
  if (stopRequest.status !== "pending") return { ok: false as const, status: 409, error: "این درخواست قبلاً بررسی شده است." };
  const refundDecision = ["refund_all", "settle_collected"].includes(String(input.refundDecision)) ? String(input.refundDecision) : stopRequest.refundDecision;
  const now = new Date();

  const financialOutcome = await prisma.$transaction(async (tx) => {
    await tx.campaignStopRequest.update({
      where: { id: input.id },
      data: {
        status: input.decision === "approve" ? "approved" : "rejected",
        refundDecision,
        adminNote: String(input.adminNote ?? "").trim().slice(0, 1200) || null,
        reviewedAt: now,
      },
    });
    if (input.decision === "reject") {
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "active", paymentEnabled: stopRequest.campaign.endAt ? stopRequest.campaign.endAt > now : false } });
      return { pendingExternalRefunds: 0 };
    }
    const payments = await tx.payment.findMany({ where: { campaignId: stopRequest.campaignId, status: PaymentStatus.success }, select: { id: true, amount: true, mock: true } });
    const gross = payments.reduce((sum, payment) => sum + payment.amount, 0);
    if (refundDecision === "refund_all") {
      const demoPaymentIds = payments.filter((payment) => payment.mock).map((payment) => payment.id);
      const pendingExternalRefunds = payments.filter((payment) => !payment.mock).length;
      await tx.payment.updateMany({ where: { id: { in: demoPaymentIds }, status: PaymentStatus.success, mock: true }, data: { status: PaymentStatus.refunded, refundedAt: now, refundReason: "campaign_stopped_by_creator" } });
      await tx.campaignOrder.updateMany({ where: { campaignId: stopRequest.campaignId, paymentId: { in: demoPaymentIds } }, data: { fulfillmentStatus: "canceled", fulfillmentNote: "بازپرداخت آزمایشی پس از تأیید توقف همراهی" } });
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "failed", paymentEnabled: false, endedAt: now, failedAt: now } });
      await reconcileCampaignFinancials(tx, stopRequest.campaignId);
      await tx.campaignSettlement.update({ where: { campaignId: stopRequest.campaignId }, data: { metadata: { approvalId: input.approvalId ?? null, pendingExternalRefunds } } });
      return { pendingExternalRefunds };
    } else {
      const settlement = calculateSettlement(gross, stopRequest.campaign.feePercent);
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "ended", fundStatus: "settlement_pending", paymentEnabled: false, currentAmount: gross, platformFeeAmount: settlement.fee, creatorNetAmount: settlement.net, endedAt: now } });
      await tx.campaignSettlement.upsert({ where: { campaignId: stopRequest.campaignId }, create: { campaignId: stopRequest.campaignId, status: "eligible", grossAmount: gross, feeAmount: settlement.fee, netAmount: settlement.net, eligibleAt: now, metadata: { approvalId: input.approvalId ?? null } }, update: { status: "eligible", grossAmount: gross, feeAmount: settlement.fee, netAmount: settlement.net, eligibleAt: now, metadata: { approvalId: input.approvalId ?? null } } });
      return { pendingExternalRefunds: 0 };
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const supporters = await prisma.payment.findMany({ where: { campaignId: stopRequest.campaignId, userId: { not: null } }, distinct: ["userId"], select: { userId: true } });
  await Promise.all(supporters.flatMap((supporter) => supporter.userId ? [dbCreateNotification({ userId: supporter.userId, type: "campaign_stop_reviewed", title: input.decision === "reject" ? "همراهی دوباره فعال شد" : refundDecision === "refund_all" ? "وضعیت بازپرداخت همراهی به‌روزرسانی شد" : "همراهی پایان یافت", body: financialOutcome.pendingExternalRefunds > 0 ? `${stopRequest.campaign.title} — پرداخت‌های بیرونی پس از بازپرداخت واقعی جداگانه ثبت می‌شوند.` : stopRequest.campaign.title, entityType: "campaign", entitySlug: stopRequest.campaign.slug, targetHref: `/hamrahi/${encodeURIComponent(stopRequest.campaign.slug)}` })] : []));

  await writeAdminRecordAudit(
    {
      actorAdminId: input.admin.adminId,
      actorEmail: input.admin.email,
      ipAddress: input.context?.ipAddress,
      userAgent: input.context?.userAgent,
    },
    {
      actionType: "campaign_stop_review",
      targetEntity: "campaignStopRequests",
      targetId: input.id,
      before: { status: stopRequest.status },
      after: { decision: input.decision, refundDecision, approvalId: input.approvalId },
      reason: input.adminNote ?? "بررسی درخواست توقف همراهی",
    },
  );
  return { ok: true as const, requestId: input.id, decision: input.decision, refundDecision };
}
