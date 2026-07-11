import { NextResponse } from "next/server";
import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { calculateSettlement } from "@/lib/campaign-finance";
import { dbCreateNotification } from "@/lib/data/notifications";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { decision?: string; adminNote?: string; refundDecision?: string };
  const decision = body.decision === "approve" ? "approve" : body.decision === "reject" ? "reject" : null;
  if (!decision) return NextResponse.json({ error: "تصمیم نامعتبر است." }, { status: 400 });

  const stopRequest = await prisma.campaignStopRequest.findUnique({ where: { id }, include: { campaign: true } });
  if (!stopRequest) return NextResponse.json({ error: "درخواست پیدا نشد." }, { status: 404 });
  if (stopRequest.status !== "pending") return NextResponse.json({ error: "این درخواست قبلاً بررسی شده است." }, { status: 409 });
  const refundDecision = ["refund_all", "settle_collected"].includes(String(body.refundDecision)) ? String(body.refundDecision) : stopRequest.refundDecision;
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.campaignStopRequest.update({ where: { id }, data: { status: decision === "approve" ? "approved" : "rejected", refundDecision, adminNote: String(body.adminNote ?? "").trim().slice(0, 1200) || null, reviewedAt: now } });
    if (decision === "reject") {
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "active", paymentEnabled: stopRequest.campaign.endAt ? stopRequest.campaign.endAt > now : false } });
      return;
    }
    const payments = await tx.payment.findMany({ where: { campaignId: stopRequest.campaignId, status: PaymentStatus.success }, select: { amount: true } });
    const gross = payments.reduce((sum, payment) => sum + payment.amount, 0);
    if (refundDecision === "refund_all") {
      await tx.payment.updateMany({ where: { campaignId: stopRequest.campaignId, status: PaymentStatus.success }, data: { status: PaymentStatus.refunded, refundedAt: now, refundReason: "campaign_stopped_by_creator" } });
      await tx.campaignOrder.updateMany({ where: { campaignId: stopRequest.campaignId }, data: { fulfillmentStatus: "canceled", fulfillmentNote: "بازپرداخت پس از تأیید توقف همراهی" } });
      await tx.campaignReward.updateMany({ where: { campaignId: stopRequest.campaignId }, data: { reservedCount: 0 } });
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "failed", fundStatus: "refunded", paymentEnabled: false, currentAmount: 0, endedAt: now, failedAt: now } });
      await tx.campaignSettlement.upsert({ where: { campaignId: stopRequest.campaignId }, create: { campaignId: stopRequest.campaignId, status: "refunded", grossAmount: gross, refundedAmount: gross, processedAt: now }, update: { status: "refunded", grossAmount: gross, refundedAmount: gross, processedAt: now } });
    } else {
      const settlement = calculateSettlement(gross, stopRequest.campaign.feePercent);
      await tx.campaign.update({ where: { id: stopRequest.campaignId }, data: { lifecycleStatus: "ended", fundStatus: "settlement_pending", paymentEnabled: false, currentAmount: gross, platformFeeAmount: settlement.fee, creatorNetAmount: settlement.net, endedAt: now } });
      await tx.campaignSettlement.upsert({ where: { campaignId: stopRequest.campaignId }, create: { campaignId: stopRequest.campaignId, status: "eligible", grossAmount: gross, feeAmount: settlement.fee, netAmount: settlement.net, eligibleAt: now }, update: { status: "eligible", grossAmount: gross, feeAmount: settlement.fee, netAmount: settlement.net, eligibleAt: now } });
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const supporters = await prisma.payment.findMany({ where: { campaignId: stopRequest.campaignId, userId: { not: null } }, distinct: ["userId"], select: { userId: true } });
  await Promise.all(supporters.flatMap((supporter) => supporter.userId ? [dbCreateNotification({ userId: supporter.userId, type: "campaign_stop_reviewed", title: decision === "reject" ? "همراهی دوباره فعال شد" : refundDecision === "refund_all" ? "بازپرداخت همراهی ثبت شد" : "همراهی پایان یافت", body: stopRequest.campaign.title, entityType: "campaign", entitySlug: stopRequest.campaign.slug, targetHref: `/hamrahi/${encodeURIComponent(stopRequest.campaign.slug)}` })] : []));
  return NextResponse.json({ ok: true });
}
