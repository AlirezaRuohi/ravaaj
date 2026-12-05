import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { logServerWarning } from "@/lib/observability/safe-log";
import { VOTE_BURST_ENTITY } from "./security-activity";
import {
  VOTE_BURST_MAX_ACCOUNT_HOURS,
  VOTE_BURST_MIN_USERS,
  VOTE_BURST_WINDOW_MINUTES,
} from "./security-policy";

type VoteBurst = {
  userCount: number;
  firstVoteAt: Date;
  lastVoteAt: Date;
  sampleUserIds: string[];
};

export async function checkProductVoteBurst(productId: string, now = new Date()) {
  const cutoff = new Date(now.getTime() - VOTE_BURST_WINDOW_MINUTES * 60_000);
  try {
    await prisma.$transaction(async (tx) => {
      // A concurrent third vote and fourth vote must not open duplicate alerts.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${`monitoring-votes:${productId}`}))`;
      const recent = await tx.adminRecord.findFirst({
        where: {
          entity: VOTE_BURST_ENTITY,
          updatedAt: { gte: cutoff },
          createdAt: { gte: cutoff },
          data: { path: ["productId"], equals: productId },
        },
        select: { id: true },
      });
      if (recent) return;

      const [burst] = await tx.$queryRaw<VoteBurst[]>`
        WITH eligible AS (
          SELECT e."userId", min(e."occurredAt") AS "votedAt"
          FROM "product_interaction_events" e
          JOIN "users" u ON u.id = e."userId"
          WHERE e."productId" = ${productId}
            AND e."interactionType" = 'vote'
            AND e.transition = 'added'
            AND e."occurredAt" BETWEEN ${cutoff} AND ${now}
            AND e."occurredAt" >= u."createdAt"
            AND e."occurredAt" - u."createdAt" <= make_interval(hours => ${VOTE_BURST_MAX_ACCOUNT_HOURS}::int)
          GROUP BY e."userId"
        )
        SELECT count(*)::int AS "userCount",
          min("votedAt") AS "firstVoteAt", max("votedAt") AS "lastVoteAt",
          (array_agg("userId" ORDER BY "votedAt", "userId"))[1:10] AS "sampleUserIds"
        FROM eligible
        HAVING count(*) >= ${VOTE_BURST_MIN_USERS}
      `;
      if (!burst) return;

      await tx.adminRecord.create({
        data: {
          entity: VOTE_BURST_ENTITY,
          recordId: randomUUID(),
          status: "open",
          riskLevel: "medium",
          data: {
            productId,
            userCount: burst.userCount,
            firstVoteAt: burst.firstVoteAt.toISOString(),
            lastVoteAt: burst.lastVoteAt.toISOString(),
            sampleUserIds: burst.sampleUserIds,
          },
        },
      });
    });
  } catch {
    logServerWarning("[security:vote-burst] check failed", { productId });
  }
}
