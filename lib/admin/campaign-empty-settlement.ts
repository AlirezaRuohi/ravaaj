import type { CampaignSettlement } from "@prisma/client";

export function isDisposableEmptyCampaignSettlement(settlement: CampaignSettlement | null | undefined): boolean {
  if (!settlement || settlement.status !== "pending") return false;
  if ([
    settlement.grossAmount, settlement.feeAmount, settlement.netAmount,
    settlement.shippingAmount, settlement.payoutAmount, settlement.refundedAmount,
    settlement.refundedShippingAmount, settlement.paidAmount, settlement.recoveryAmount,
  ].some((amount) => amount !== 0)) return false;
  if (
    settlement.payoutAccountId || settlement.destinationIban || settlement.destinationAccountHolder
    || settlement.payoutReference || settlement.paidByAdminId || settlement.eligibleAt
    || settlement.processedAt || settlement.settledAt
  ) return false;
  const metadata = settlement.metadata;
  return metadata === null || (
    typeof metadata === "object" && !Array.isArray(metadata) && Object.keys(metadata).length === 0
  );
}
