import { z } from "zod";

export const campaignStopReviewSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("approve"),
    adminNote: z.string().trim().max(1200).optional(),
    refundDecision: z.enum(["refund_all", "settle_collected"]),
  }).strict(),
  z.object({
    decision: z.literal("reject"),
    adminNote: z.string().trim().max(1200).optional(),
    refundDecision: z.enum(["refund_all", "settle_collected", "review"]).optional(),
  }).strict(),
]);

export type CampaignStopReviewInput = z.infer<typeof campaignStopReviewSchema>;
export type FinalCampaignStopFinancialDecision = "refund_all" | "settle_collected" | "review";

export function normalizeCampaignStopFinancialDecision(input: {
  decision: "approve" | "reject";
  refundDecision?: unknown;
}): FinalCampaignStopFinancialDecision | null {
  if (input.decision === "reject") return "review";
  if (input.refundDecision === "refund_all" || input.refundDecision === "settle_collected") {
    return input.refundDecision;
  }
  return null;
}

export function campaignStopRequiredPermissions(input: {
  decision: "approve" | "reject";
  refundDecision: FinalCampaignStopFinancialDecision;
}) {
  const permissions = ["campaigns.manage_status"];
  if (input.decision === "approve" && input.refundDecision === "refund_all") permissions.push("payments.refund");
  if (input.decision === "approve" && input.refundDecision === "settle_collected") permissions.push("settlements.pay");
  return permissions;
}
