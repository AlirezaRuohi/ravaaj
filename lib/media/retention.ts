import { prisma } from "@/lib/db/prisma";
import { deleteMediaAsset } from "@/lib/admin/media-management";

const DAY_MS = 86_400_000;

export async function enforceMediaRetentionPolicy(options: {
  now?: Date;
  limit?: number;
  deadlineAt?: number;
} = {}) {
  const now = options.now ?? new Date();
  const limit = Math.min(200, Math.max(1, options.limit ?? 50));
  const softDeleteBefore = new Date(now.getTime() - 30 * DAY_MS);
  const unapprovedBefore = new Date(now.getTime() - 30 * DAY_MS);
  const candidates = await prisma.mediaAsset.findMany({
    where: {
      OR: [
        { retentionUntil: { lte: now } },
        { deletedAt: { lte: softDeleteBefore } },
        {
          reviewStatus: { in: ["rejected", "pending_review"] },
          createdAt: { lte: unapprovedBefore },
          usageContext: { not: "evidence" },
        },
      ],
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
  let deleted = 0;
  let retained = 0;
  let stoppedByDeadline = false;
  for (const candidate of candidates) {
    if (options.deadlineAt && Date.now() >= options.deadlineAt) {
      stoppedByDeadline = true;
      break;
    }
    const result = await deleteMediaAsset(
      candidate.id,
      {
        mode: "hard",
        reason: "اجرای سیاست نگهداری رسانه",
      },
      { actorEmail: "system:media-retention" },
    );
    if (result.ok) deleted += 1;
    else retained += 1;
  }
  return {
    checked: deleted + retained,
    deleted,
    retained,
    stoppedByDeadline,
  };
}
