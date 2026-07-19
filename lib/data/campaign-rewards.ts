import type { Prisma } from "@prisma/client";

export type CampaignRewardSyncInput = {
  legacyId: string;
  title: string;
  description?: string | null;
  kind: string;
  amount: number;
  capacity?: number | null;
  sortOrder: number;
  deliveryEstimate?: string | null;
  deliveryDaysAfterEnd?: number | null;
  requiresShipping: boolean;
  addressRequired: boolean;
  perUserLimit?: number | null;
  shippingCost?: number;
  pickupInstructions?: string | null;
};

/**
 * Rewards referenced by historical orders are never deleted. Existing rows are
 * updated in place, removed rewards become inactive, and new rewards get a new
 * record. This keeps order.rewardId stable while still allowing admins to edit
 * current campaign terms.
 */
export async function syncCampaignRewards(
  tx: Prisma.TransactionClient,
  campaignId: string,
  rewards: CampaignRewardSyncInput[],
) {
  const existing = await tx.campaignReward.findMany({ where: { campaignId } });
  const byLegacy = new Map(existing.filter((row) => row.legacyId).map((row) => [row.legacyId!, row] as const));
  const retainedIds = new Set<string>();

  for (const reward of rewards) {
    const current = byLegacy.get(reward.legacyId);
    if (current) {
      retainedIds.add(current.id);
      await tx.campaignReward.update({
        where: { id: current.id },
        data: {
          title: reward.title,
          description: reward.description ?? null,
          kind: reward.kind,
          amount: reward.amount,
          capacity: reward.capacity ?? null,
          sortOrder: reward.sortOrder,
          deliveryEstimate: reward.deliveryEstimate ?? null,
          deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd ?? null,
          requiresShipping: reward.requiresShipping,
          addressRequired: reward.addressRequired,
          perUserLimit: reward.perUserLimit ?? null,
          shippingCost: reward.shippingCost ?? 0,
          pickupInstructions: reward.pickupInstructions ?? null,
          active: true,
        },
      });
      continue;
    }
    const created = await tx.campaignReward.create({
      data: {
        campaignId,
        legacyId: reward.legacyId,
        title: reward.title,
        description: reward.description ?? null,
        kind: reward.kind,
        amount: reward.amount,
        capacity: reward.capacity ?? null,
        sortOrder: reward.sortOrder,
        deliveryEstimate: reward.deliveryEstimate ?? null,
        deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd ?? null,
        requiresShipping: reward.requiresShipping,
        addressRequired: reward.addressRequired,
        perUserLimit: reward.perUserLimit ?? null,
        shippingCost: reward.shippingCost ?? 0,
        pickupInstructions: reward.pickupInstructions ?? null,
        active: true,
      },
    });
    retainedIds.add(created.id);
  }

  await tx.campaignReward.updateMany({
    where: { campaignId, ...(retainedIds.size ? { id: { notIn: [...retainedIds] } } : {}) },
    data: { active: false },
  });
}
