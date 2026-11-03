import { PaymentMethod, PaymentPurpose, PaymentStatus, ReviewStatus, Prisma, type Payment, type CampaignReward } from "@prisma/client";
import { canAcceptCampaignPayment, normalizePrivacyMode } from "@/lib/campaign-finance";
import { parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import { reconcileCampaignFinancials } from "@/lib/payments/reconciliation";

type Tx = Prisma.TransactionClient;
type ManualPayment = Pick<Payment, "id" | "userId" | "amount" | "campaignId" | "method" | "purpose" | "metadata">;
type CampaignApproval = {
  campaignId: string;
  reward: CampaignReward | null;
  openSupport: boolean;
  metadata: Record<string, unknown>;
};
export class ManualCampaignApprovalBlocked extends Error {}

function object(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function asText(value: unknown, max = 1000): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

export async function validateManualCampaignApproval(tx: Tx, payment: ManualPayment): Promise<CampaignApproval> {
  if (!payment.campaignId || !payment.userId || payment.purpose !== PaymentPurpose.campaign_support || payment.method !== PaymentMethod.manual_card_to_card) {
    throw new ManualCampaignApprovalBlocked("هدف پرداخت دستی همراهی معتبر نیست.");
  }
  const financeKey = "campaign-finance:" + payment.campaignId;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${financeKey}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: payment.campaignId },
    select: {
      id: true, status: true, lifecycleStatus: true, paymentEnabled: true,
      endAt: true, ownerWorkspaceId: true, creatorId: true, metadata: true,
    },
  });
  if (!campaign || (campaign.status !== ReviewStatus.approved && campaign.status !== ReviewStatus.published)) {
    throw new ManualCampaignApprovalBlocked("همراهی دیگر قابل دریافت وجه نیست. وضعیت بازگشت وجه را به‌صورت دستی پیگیری کن.");
  }
  const lifecycle = canAcceptCampaignPayment({
    lifecycleStatus: campaign.lifecycleStatus,
    paymentEnabled: campaign.paymentEnabled,
    endAt: campaign.endAt,
  });
  if (!lifecycle.ok) {
    throw new ManualCampaignApprovalBlocked("مهلت یا امکان دریافت وجه این همراهی تغییر کرده است؛ واریز را بدون تخصیص وجه بررسی کن.");
  }
  let settlementVerified = false;
  if (campaign.ownerWorkspaceId) {
    const payout = await tx.payoutAccount.findFirst({
      where: { workspaceId: campaign.ownerWorkspaceId, status: "verified", isDefault: true },
      select: { id: true },
    });
    const legacy = payout ? null : await tx.creator.findUnique({
      where: { workspaceId: campaign.ownerWorkspaceId }, select: { metadata: true },
    });
    settlementVerified = Boolean(payout) || isCreatorSettlementVerified(legacy?.metadata);
  } else {
    const creator = campaign.creatorId
      ? await tx.creator.findUnique({ where: { userId: campaign.creatorId }, select: { metadata: true } })
      : null;
    settlementVerified = isCreatorSettlementVerified(creator?.metadata);
  }
  if (!settlementVerified) {
    throw new ManualCampaignApprovalBlocked("حساب تسویه سازنده تأییدشده نیست؛ وجه را به همراهی تخصیص نده.");
  }

  const metadata = object(payment.metadata);
  const rewardId = asText(metadata.rewardId, 150);
  if (!rewardId) throw new ManualCampaignApprovalBlocked("اطلاعات سطح همراهی ناقص است.");
  if (rewardId === "open-support") {
    const campaignMeta = object(campaign.metadata);
    const openAllowed = Boolean(campaignMeta.allowOpenSupport) || parseCampaignAmount(campaignMeta.minPledge) > 0;
    const minimum = parseCampaignAmount(campaignMeta.openSupportMinAmount ?? campaignMeta.minPledge);
    if (!openAllowed || minimum <= 0 || minimum !== payment.amount || metadata.rewardBaseAmount !== minimum) {
      throw new ManualCampaignApprovalBlocked("شرایط حمایت آزاد تغییر کرده است؛ قبل از تخصیص وجه بررسی کن.");
    }
    return { campaignId: campaign.id, reward: null, openSupport: true, metadata };
  }

  const reward = await tx.campaignReward.findFirst({ where: { id: rewardId, campaignId: campaign.id, active: true } });
  if (!reward || reward.amount <= 0 || reward.amount + Math.max(0, reward.shippingCost) !== payment.amount
    || metadata.rewardTitle !== reward.title || metadata.rewardBaseAmount !== reward.amount
    || metadata.shippingCost !== reward.shippingCost
    || metadata.rewardKind !== reward.kind
    || metadata.rewardRequiresShipping !== reward.requiresShipping
    || metadata.rewardAddressRequired !== reward.addressRequired
    || metadata.rewardCapacity !== reward.capacity
    || metadata.rewardPerUserLimit !== reward.perUserLimit) {
    throw new ManualCampaignApprovalBlocked("سطح همراهی یا مبلغ آن تغییر کرده است؛ وجه نباید به‌صورت خودکار تخصیص پیدا کند.");
  }
  if (reward.perUserLimit != null) {
    const existing = await tx.campaignOrder.count({
      where: {
        campaignId: campaign.id, userId: payment.userId, rewardId: reward.id,
        payment: { status: PaymentStatus.success },
        fulfillmentStatus: { notIn: ["canceled", "returned"] },
      },
    });
    if (existing >= reward.perUserLimit) {
      throw new ManualCampaignApprovalBlocked("سقف انتخاب این سطح برای کاربر تکمیل شده است؛ پیش از تخصیص وجه بررسی کن.");
    }
  }
  const reservation = await tx.campaignReward.updateMany({
    where: {
      id: reward.id, campaignId: campaign.id, active: true,
      ...(reward.capacity === null ? {} : { reservedCount: { lt: reward.capacity } }),
    },
    data: { reservedCount: { increment: 1 } },
  });
  if (reservation.count !== 1) throw new ManualCampaignApprovalBlocked("ظرفیت هدیه تکمیل شده است؛ وجه را به‌صورت خودکار تخصیص نده.");
  return { campaignId: campaign.id, reward, openSupport: false, metadata };
}

export async function completeManualCampaignApproval(tx: Tx, payment: ManualPayment, approval: CampaignApproval) {
  if (!payment.userId) throw new ManualCampaignApprovalBlocked("هویت پرداخت‌کننده مشخص نیست.");
  const { reward, metadata, openSupport, campaignId } = approval;
  const shipping = openSupport ? 0 : reward?.shippingCost ?? 0;
  await tx.campaignOrder.create({
    data: {
      campaignId, paymentId: payment.id, userId: payment.userId,
      rewardId: openSupport ? null : reward?.id ?? null,
      rewardLegacyId: openSupport ? "open-support" : reward?.legacyId ?? null,
      rewardTitle: openSupport ? "حمایت بدون هدیه" : reward?.title ?? null,
      rewardDescription: reward?.description ?? null,
      rewardKind: openSupport ? "donation" : reward?.kind ?? null,
      rewardAmount: payment.amount - shipping,
      rewardDeliveryEstimate: reward?.deliveryEstimate ?? null,
      rewardDeliveryDaysAfterEnd: reward?.deliveryDaysAfterEnd ?? null,
      rewardRequiresShipping: reward?.requiresShipping ?? false,
      rewardAddressRequired: reward?.addressRequired ?? false,
      rewardCapacity: reward?.capacity ?? null,
      rewardPerUserLimit: reward?.perUserLimit ?? null,
      rewardShippingCost: shipping,
      rewardPickupInstructions: reward?.pickupInstructions ?? null,
      amount: payment.amount,
      fulfillmentStatus: openSupport || reward?.kind === "donation" ? "no_fulfillment_required" : "pending_preparation",
      privacyMode: normalizePrivacyMode(metadata.privacyMode),
      hideAmount: metadata.hideAmount === true,
      publicDisplayName: asText(metadata.publicDisplayName, 80),
      recipientName: reward?.requiresShipping ? asText(metadata.recipientName, 120) : null,
      recipientPhone: reward?.requiresShipping ? asText(metadata.recipientPhone, 30) : null,
      shippingProvince: reward?.requiresShipping ? asText(metadata.shippingProvince, 80) : null,
      shippingCity: reward?.requiresShipping ? asText(metadata.shippingCity, 80) : null,
      shippingAddress: reward?.requiresShipping ? asText(metadata.shippingAddress, 800) : null,
      postalCode: reward?.requiresShipping ? asText(metadata.postalCode, 10) : null,
    },
  });
  const campaign = await tx.campaign.findUniqueOrThrow({ where: { id: campaignId }, select: { slug: true } });
  await tx.entityInteraction.upsert({
    where: { userId_entityType_slug_type: { userId: payment.userId, entityType: "campaign", slug: campaign.slug, type: "support" } },
    create: { userId: payment.userId, entityType: "campaign", slug: campaign.slug, type: "support" },
    update: {},
  });
  await reconcileCampaignFinancials(tx, campaignId);
}
