import "dotenv/config";
import { PaymentMethod, PaymentPurpose, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "../lib/db/prisma";

async function main() {
  const pending = await prisma.payment.findMany({
    where: {
      userId: { not: null },
      billingWorkspaceId: null,
      method: PaymentMethod.manual_card_to_card,
      purpose: PaymentPurpose.wallet_topup,
    },
    select: { id: true, userId: true },
    orderBy: { createdAt: "asc" },
  });

  const updated = await prisma.$transaction(async (tx) => {
    let repaired = 0;
    for (const payment of pending) {
      if (!payment.userId) throw new Error("Legacy card-transfer repair requires an identified payer.");
      const workspaceId = "ws_personal_" + payment.userId;
      const [workspace, membership] = await Promise.all([
        tx.workspace.findUnique({
          where: { id: workspaceId },
          select: { type: true, status: true, createdByUserId: true },
        }),
        tx.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId, userId: payment.userId } },
          select: { role: true, status: true },
        }),
      ]);
      if (
        !workspace || workspace.type !== WorkspaceType.personal
        || workspace.status !== "active" || workspace.createdByUserId !== payment.userId
        || !membership || membership.role !== WorkspaceMemberRole.owner || membership.status !== "active"
      ) {
        throw new Error("Legacy card-transfer payer workspace cannot be verified. Manual review is required.");
      }
      const result = await tx.payment.updateMany({
        where: {
          id: payment.id,
          userId: payment.userId,
          billingWorkspaceId: null,
          method: PaymentMethod.manual_card_to_card,
          purpose: PaymentPurpose.wallet_topup,
        },
        data: { billingWorkspaceId: workspaceId },
      });
      if (result.count !== 1) throw new Error("Legacy card-transfer changed concurrently; retry after inspection.");
      repaired += result.count;
    }
    return repaired;
  });
  console.log("Verified legacy wallet card-transfer billing workspaces repaired: " + updated);
}

main()
  .catch((error) => {
    console.error("Verified card-transfer workspace repair failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
