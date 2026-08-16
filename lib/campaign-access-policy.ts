import type { ReviewStatus } from "@prisma/client";

export const PUBLIC_CAMPAIGN_REVIEW_STATUSES = ["approved", "published"] as const satisfies readonly ReviewStatus[];
export const PUBLIC_CAMPAIGN_LIFECYCLES = ["active", "paused", "stop_requested", "successful", "failed", "ended"] as const;
export const INTERACTIVE_CAMPAIGN_LIFECYCLES = ["active"] as const;

export type CampaignAccessRowLike = {
  id: string;
  slug: string;
  creatorId: string | null;
  ownerWorkspaceId?: string | null;
  status: ReviewStatus;
  lifecycleStatus: string;
  discussionsClosed?: boolean;
};

export type CampaignAccessActor = { userId?: string | null; isAdmin?: boolean };

export function resolveCampaignAccessPolicy(campaign: CampaignAccessRowLike | null, actor: CampaignAccessActor = {}) {
  const isOwner = Boolean(campaign && actor.userId && campaign.creatorId === actor.userId);
  const isAdmin = Boolean(actor.isAdmin);
  const reviewIsPublic = Boolean(campaign && (PUBLIC_CAMPAIGN_REVIEW_STATUSES as readonly string[]).includes(campaign.status));
  const lifecycleIsPublic = Boolean(campaign && (PUBLIC_CAMPAIGN_LIFECYCLES as readonly string[]).includes(campaign.lifecycleStatus));
  const isPublic = reviewIsPublic && lifecycleIsPublic;
  const canManage = Boolean(campaign && (isOwner || isAdmin));
  const canView = Boolean(campaign && (isPublic || canManage));
  const canInteract = Boolean(
    campaign &&
      (canManage || (reviewIsPublic && (INTERACTIVE_CAMPAIGN_LIFECYCLES as readonly string[]).includes(campaign.lifecycleStatus))),
  );
  return { campaign, isOwner, isAdmin, isPublic, canView, canInteract, canManage };
}
