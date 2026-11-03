import { prisma } from "@/lib/db/prisma";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";

export async function campaignCheckoutSettlementReady(campaign: {
  ownerWorkspaceId: string | null;
  creatorId: string | null;
}) {
  if (campaign.ownerWorkspaceId) {
    const payout = await prisma.payoutAccount.findFirst({
      where: { workspaceId: campaign.ownerWorkspaceId, status: "verified", isDefault: true },
      select: { id: true },
    });
    if (payout) return true;
    const legacy = await prisma.creator.findUnique({
      where: { workspaceId: campaign.ownerWorkspaceId },
      select: { metadata: true },
    });
    return isCreatorSettlementVerified(legacy?.metadata);
  }
  const creator = campaign.creatorId
    ? await prisma.creator.findUnique({ where: { userId: campaign.creatorId }, select: { metadata: true } })
    : null;
  return isCreatorSettlementVerified(creator?.metadata);
}
