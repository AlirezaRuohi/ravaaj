import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import {
  INTERACTIVE_CAMPAIGN_LIFECYCLES,
  PUBLIC_CAMPAIGN_LIFECYCLES,
  PUBLIC_CAMPAIGN_REVIEW_STATUSES,
  resolveCampaignAccessPolicy,
  type CampaignAccessActor,
  type CampaignAccessRowLike,
} from "@/lib/campaign-access-policy";

export { INTERACTIVE_CAMPAIGN_LIFECYCLES, PUBLIC_CAMPAIGN_LIFECYCLES, PUBLIC_CAMPAIGN_REVIEW_STATUSES };
export type CampaignActor = CampaignAccessActor;
export type CampaignAccess = ReturnType<typeof resolveCampaignAccessPolicy>;

export function resolveCampaignAccess(campaign: CampaignAccessRowLike | null, actor: CampaignActor = {}): CampaignAccess {
  return resolveCampaignAccessPolicy(campaign, actor);
}

export async function dbGetCampaignAccess(slug: string, actor: CampaignActor = {}): Promise<CampaignAccess> {
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    select: { id: true, slug: true, creatorId: true, status: true, lifecycleStatus: true, discussionsClosed: true },
  });
  return resolveCampaignAccess(campaign, actor);
}
