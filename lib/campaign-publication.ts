import { Prisma, ReviewStatus } from "@prisma/client";
import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";
import { calculateEndAt } from "@/lib/campaign-finance";
import { normalizeCampaignDuration, normalizeFundingModel } from "@/lib/campaign-taxonomy";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import {
  CampaignPublicationValidationError,
  validateCampaignPublicContent,
} from "@/lib/campaign-public-content";

const DAY_MS = 86_400_000;

function utcCalendarDay(value: Date) {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

type Tx = Prisma.TransactionClient;

export function campaignJsonRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function campaignInitialFundStatus(fundingModel: unknown) {
  return normalizeFundingModel(fundingModel) === "all-or-nothing" ? "held" : "collecting";
}

export function campaignPaymentsOnPublishEnabled(metadata: unknown) {
  return campaignJsonRecord(metadata).enablePaymentsOnPublish !== false;
}

export function campaignDeliveryLeadDays(deliveryDate: Date | null, expectedEndAt: Date | null) {
  if (!deliveryDate || !expectedEndAt) return null;
  return Math.max(1, Math.ceil((deliveryDate.getTime() - expectedEndAt.getTime()) / DAY_MS));
}

export function campaignDeliveryDateForPublication(input: {
  deliveryDate: Date | null;
  metadata: unknown;
  createdAt: Date;
  publishedEndAt: Date;
  durationDays: number;
}) {
  if (!input.deliveryDate) return null;
  const metadata = campaignJsonRecord(input.metadata);
  const explicitLead = Number(metadata.deliveryLeadDays);
  if (Number.isFinite(explicitLead) && explicitLead >= 1) {
    return new Date(input.publishedEndAt.getTime() + Math.ceil(explicitLead) * DAY_MS);
  }
  if (utcCalendarDay(input.deliveryDate) > utcCalendarDay(input.publishedEndAt)) return input.deliveryDate;
  const originalExpectedEnd = calculateEndAt(input.createdAt, input.durationDays);
  const derivedLead = campaignDeliveryLeadDays(input.deliveryDate, originalExpectedEnd) ?? 1;
  return new Date(input.publishedEndAt.getTime() + derivedLead * DAY_MS);
}

export async function publishCampaignLifecycle(
  tx: Tx,
  campaignId: string,
  input: { publishedAt?: Date; forcePaymentPreference?: boolean; expectedLifecycle?: string | string[] } = {},
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      status: true,
      lifecycleStatus: true,
      creatorId: true,
      ownerWorkspaceId: true,
      productId: true,
      title: true,
      summary: true,
      description: true,
      targetAmount: true,
      rewards: true,
      refundPolicy: true,
      fundingModel: true,
      scheduledPublishAt: true,
      endAt: true,
      deliveryDate: true,
      createdAt: true,
      metadata: true,
      mediaItems: { where: { type: "image" }, select: { id: true } },
      rewardTiers: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: {
          title: true, description: true, amount: true, kind: true,
          deliveryEstimate: true, deliveryDaysAfterEnd: true, requiresShipping: true,
          addressRequired: true, perUserLimit: true, shippingCost: true, pickupInstructions: true,
        },
      },
    },
  });
  if (!campaign) return null;
  if (input.expectedLifecycle) {
    const allowed = Array.isArray(input.expectedLifecycle) ? input.expectedLifecycle : [input.expectedLifecycle];
    if (!allowed.includes(campaign.lifecycleStatus)) return null;
  }

  const now = input.publishedAt ?? new Date();
  const metadata = campaignJsonRecord(campaign.metadata);
  const publicationContent = validateCampaignPublicContent({
    title: campaign.title,
    summary: campaign.summary,
    description: campaign.description,
    category: metadata.category,
    image: metadata.image,
    mediaCount: campaign.mediaItems.length,
    suitableFor: metadata.suitableFor,
    suitableForDescription: metadata.suitableForDescription,
    risks: metadata.risks,
    refundPolicy: campaign.refundPolicy,
    campaignType: metadata.campaignType,
    fundingModel: campaign.fundingModel,
    targetAmount: campaign.targetAmount,
    allowOpenSupport: metadata.allowOpenSupport,
    openSupportMinAmount: metadata.openSupportMinAmount ?? metadata.minPledge,
    rewards: campaign.rewardTiers.length ? campaign.rewardTiers : campaign.rewards,
    hasProduct: Boolean(campaign.productId),
  });
  if (!publicationContent.ok) {
    throw new CampaignPublicationValidationError(publicationContent.errors);
  }
  const creatorVerification = campaign.creatorId
    ? await tx.creator.findFirst({
        where: {
          OR: [
            ...(campaign.ownerWorkspaceId ? [{ workspaceId: campaign.ownerWorkspaceId }] : []),
            { userId: campaign.creatorId, workspaceId: null },
          ],
        },
        select: { verification: true, status: true },
      })
    : null;
  const creatorVerified = creatorVerification?.verification === "verified"
    && ["approved", "active", "verified"].includes(creatorVerification.status);
  if (!creatorVerified) {
    throw new CampaignPublicationValidationError([
      "CREATOR_VERIFICATION_REQUIRED: پیش از انتشار و فعال‌سازی همراهی مالی، احراز سازنده باید تأیید شود.",
    ]);
  }
  const durationDays = normalizeCampaignDuration(metadata.durationDays);
  const endAt = calculateEndAt(now, durationDays);
  const deliveryDate = campaignDeliveryDateForPublication({
    deliveryDate: campaign.deliveryDate,
    metadata,
    createdAt: campaign.createdAt,
    publishedEndAt: endAt,
    durationDays,
  });
  const creator = campaign.creatorId
    ? await tx.creator.findUnique({ where: { userId: campaign.creatorId }, select: { metadata: true } })
    : null;
  const settlementVerified = isCreatorSettlementVerified(creator?.metadata);
  const paymentPreference = input.forcePaymentPreference ?? campaignPaymentsOnPublishEnabled(metadata);
  const paymentEnabled = settlementVerified && paymentPreference;
  const nextMetadata = { ...metadata };
  nextMetadata.enablePaymentsOnPublish = paymentPreference;
  delete nextMetadata.paymentPausedByAdmin;
  delete nextMetadata.paymentPausedByAdminAt;
  delete nextMetadata.paymentPausedByAdminReason;
  if (!settlementVerified && paymentPreference) {
    nextMetadata.paymentBlockedBySettlement = true;
    nextMetadata.paymentBlockedReason = "settlement_account_pending";
    nextMetadata.paymentBlockedAt = now.toISOString();
  } else {
    delete nextMetadata.paymentBlockedBySettlement;
    delete nextMetadata.paymentBlockedReason;
    delete nextMetadata.paymentBlockedAt;
  }
  if (!paymentPreference) {
    nextMetadata.paymentBlockedReason = "payment_disabled_on_publish";
    nextMetadata.paymentDisabledOnPublishAt = now.toISOString();
  } else {
    delete nextMetadata.paymentDisabledOnPublishAt;
  }

  const updated = await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      status: ReviewStatus.published,
      lifecycleStatus: "active",
      scheduledPublishAt: null,
      publishedAt: now,
      endAt,
      deliveryDate,
      paymentEnabled,
      fundStatus: campaignInitialFundStatus(campaign.fundingModel),
      metadata: nextMetadata as Prisma.InputJsonValue,
    },
  });
  await enqueueMakerPublication(tx, "campaign", campaign.id);
  return { campaign: updated, paymentEnabled, settlementVerified, paymentPreference };
}

export async function pauseCampaignLifecycle(
  tx: Tx,
  campaignId: string,
  input: { reason?: string; actor?: string } = {},
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: { id: true, metadata: true, lifecycleStatus: true, paymentEnabled: true, endAt: true, deliveryDate: true },
  });
  if (!campaign) return null;
  if (!["active", "stop_requested"].includes(campaign.lifecycleStatus)) return null;
  const now = new Date();
  const metadata = campaignJsonRecord(campaign.metadata);
  const updated = await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      status: ReviewStatus.paused,
      lifecycleStatus: "paused",
      paymentEnabled: false,
      metadata: {
        ...metadata,
        paymentPausedByAdmin: true,
        paymentPausedByAdminAt: now.toISOString(),
        paymentPausedByAdminReason: input.reason || null,
        paymentPausedByAdminActor: input.actor || null,
        previousLifecycleStatus: campaign.lifecycleStatus,
        previousPaymentEnabled: campaign.paymentEnabled,
        pauseStartedAt: now.toISOString(),
        pauseRemainingDurationMs: campaign.endAt ? Math.max(0, campaign.endAt.getTime() - now.getTime()) : null,
        pauseDeliveryLeadDays: campaignDeliveryLeadDays(campaign.deliveryDate, campaign.endAt),
      } as Prisma.InputJsonValue,
    },
  });
  return { campaign: updated };
}


export async function resumeCampaignLifecycle(
  tx: Tx,
  campaignId: string,
  input: { resumedAt?: Date; actor?: string } = {},
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      status: true,
      lifecycleStatus: true,
      creatorId: true,
      paymentEnabled: true,
      endAt: true,
      deliveryDate: true,
      metadata: true,
    },
  });
  if (!campaign || campaign.lifecycleStatus !== "paused") return null;

  const now = input.resumedAt ?? new Date();
  const metadata = campaignJsonRecord(campaign.metadata);
  const storedRemaining = Number(metadata.pauseRemainingDurationMs);
  const remainingDurationMs = Number.isFinite(storedRemaining) && storedRemaining > 0
    ? Math.floor(storedRemaining)
    : campaign.endAt
      ? Math.max(0, campaign.endAt.getTime() - now.getTime())
      : 0;
  if (remainingDurationMs <= 0) {
    return { expired: true as const, campaign };
  }

  const endAt = new Date(now.getTime() + remainingDurationMs);
  const storedLead = Number(metadata.pauseDeliveryLeadDays);
  const deliveryDate = campaign.deliveryDate
    ? Number.isFinite(storedLead) && storedLead >= 1
      ? new Date(endAt.getTime() + Math.ceil(storedLead) * DAY_MS)
      : campaign.endAt
        ? new Date(campaign.deliveryDate.getTime() + Math.max(0, endAt.getTime() - campaign.endAt.getTime()))
        : campaign.deliveryDate
    : null;
  const creator = campaign.creatorId
    ? await tx.creator.findUnique({ where: { userId: campaign.creatorId }, select: { metadata: true } })
    : null;
  const settlementVerified = isCreatorSettlementVerified(creator?.metadata);
  const paymentPreference = campaignPaymentsOnPublishEnabled(metadata);
  const wasPaymentEnabled = metadata.previousPaymentEnabled === true;
  const wasSettlementBlocked = metadata.paymentBlockedBySettlement === true;
  const paymentEnabled = settlementVerified && paymentPreference && (wasPaymentEnabled || wasSettlementBlocked);
  const nextMetadata = { ...metadata };
  delete nextMetadata.paymentPausedByAdmin;
  delete nextMetadata.paymentPausedByAdminAt;
  delete nextMetadata.paymentPausedByAdminReason;
  delete nextMetadata.paymentPausedByAdminActor;
  delete nextMetadata.pauseStartedAt;
  delete nextMetadata.pauseRemainingDurationMs;
  delete nextMetadata.pauseDeliveryLeadDays;
  delete nextMetadata.previousLifecycleStatus;
  delete nextMetadata.previousPaymentEnabled;
  nextMetadata.lastResumedAt = now.toISOString();
  nextMetadata.lastResumedBy = input.actor ?? null;
  if (!settlementVerified && paymentPreference && (wasPaymentEnabled || wasSettlementBlocked)) {
    nextMetadata.paymentBlockedBySettlement = true;
    nextMetadata.paymentBlockedReason = "settlement_account_pending";
    nextMetadata.paymentBlockedAt = now.toISOString();
  } else {
    delete nextMetadata.paymentBlockedBySettlement;
    delete nextMetadata.paymentBlockedReason;
    delete nextMetadata.paymentBlockedAt;
  }

  const updated = await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      status: ReviewStatus.published,
      lifecycleStatus: "active",
      paymentEnabled,
      endAt,
      deliveryDate,
      metadata: nextMetadata as Prisma.InputJsonValue,
    },
  });
  return { expired: false as const, campaign: updated, paymentEnabled, settlementVerified, paymentPreference };
}
