import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import {
  SECURITY_ACTIVITY_ENTITY,
  VOTE_BURST_ENTITY,
  secureActivityCutoff,
} from "@/lib/observability/security-activity";

export const MONITORING_PAGE_SIZE = 30;

export type MonitoringDays = 1 | 7 | 30;

function monitoringCutoff(days: MonitoringDays) {
  return days === 30 ? secureActivityCutoff() : new Date(Date.now() - days * 24 * 60 * 60_000);
}

export async function readSecurityActivity(
  page: number,
  canSeeIp: boolean,
  query?: string,
  filters: { days?: MonitoringDays; kind?: string } = {},
) {
  const cutoff = monitoringCutoff(filters.days ?? (query ? 30 : 7));
  return prisma.$queryRaw<Array<{
    requestId: string;
    createdAt: Date;
    kind: string | null;
    userId: string | null;
    target: string | null;
    ipAddress: string | null;
    method: string | null;
    path: string | null;
    status: string | null;
  }>>`
    SELECT "recordId" AS "requestId", "createdAt", status AS kind,
      data->>'userId' AS "userId", data->>'target' AS target, data->>'status' AS status,
      data->>'method' AS method, data->>'path' AS path,
      CASE WHEN ${canSeeIp} THEN data->>'ipAddress' END AS "ipAddress"
    FROM "admin_records"
    WHERE entity = ${SECURITY_ACTIVITY_ENTITY} AND "updatedAt" >= ${cutoff}
    ${filters.kind ? Prisma.sql`AND status = ${filters.kind}` : Prisma.empty}
    ${query ? Prisma.sql`AND ("recordId" = ${query} OR data->>'userId' = ${query} OR data->>'target' = ${query}
      ${canSeeIp ? Prisma.sql`OR data->>'ipAddress' = ${query}` : Prisma.empty})` : Prisma.empty}
    ORDER BY "updatedAt" DESC, "recordId" DESC
    LIMIT ${MONITORING_PAGE_SIZE + 1} OFFSET ${(page - 1) * MONITORING_PAGE_SIZE}
  `;
}

export async function readProductEvents(
  page: number,
  filters: { days: MonitoringDays; kind?: string; userId?: string; query?: string },
) {
  const { days, kind, userId, query } = filters;
  return prisma.productInteractionEvent.findMany({
    where: {
      userId,
      occurredAt: { gte: monitoringCutoff(days) },
      transition: { not: "unchanged" },
      interactionType: kind,
      OR: query ? [
        { userId: query }, { requestId: query }, { productId: query }, { product: { slug: query } },
      ] : undefined,
    },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * MONITORING_PAGE_SIZE,
    take: MONITORING_PAGE_SIZE + 1,
    select: {
      eventId: true,
      requestId: true,
      userId: true,
      product: { select: { id: true, title: true } },
      interactionType: true,
      transition: true,
      occurredAt: true,
    },
  });
}

export function countOpenVoteAlerts() {
  return prisma.adminRecord.count({ where: { entity: VOTE_BURST_ENTITY, status: "open" } });
}

export async function readVoteAlerts(status: "open" | "reviewed", page: number) {
  const alerts = await prisma.adminRecord.findMany({
    where: { entity: VOTE_BURST_ENTITY, status },
    orderBy: [{ updatedAt: "desc" }, { recordId: "desc" }],
    skip: (page - 1) * MONITORING_PAGE_SIZE,
    take: MONITORING_PAGE_SIZE + 1,
    select: { recordId: true, createdAt: true, updatedAt: true, data: true },
  });
  const evidence = alerts.flatMap(({ data, ...row }) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return [];
    const { productId, userCount, firstVoteAt, lastVoteAt, sampleUserIds } = data;
    if (typeof productId !== "string" || typeof userCount !== "number" ||
        typeof firstVoteAt !== "string" || !Number.isFinite(Date.parse(firstVoteAt)) ||
        typeof lastVoteAt !== "string" || !Number.isFinite(Date.parse(lastVoteAt)) ||
        !Array.isArray(sampleUserIds)) return [];
    return [{
      ...row, productId, userCount, firstVoteAt, lastVoteAt,
      sampleUserIds: sampleUserIds.filter((value): value is string => typeof value === "string"),
    }];
  });
  const products = await prisma.product.findMany({
    where: { id: { in: evidence.map((alert) => alert.productId) } },
    select: { id: true, title: true },
  });
  const titles = new Map(products.map((product) => [product.id, product.title]));
  return evidence.map((alert) => ({ ...alert, productTitle: titles.get(alert.productId) ?? null }));
}

export async function reviewVoteAlert(id: string, reason: string, audit: AdminAuditContext) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.adminRecord.updateMany({
      where: { entity: VOTE_BURST_ENTITY, recordId: id, status: "open" },
      data: { status: "reviewed" },
    });
    if (result.count !== 1) return false;

    await appendAdminAudit(tx, audit, {
      actionType: "product_vote_alert_reviewed",
      targetEntity: VOTE_BURST_ENTITY,
      targetId: id,
      before: { status: "open" },
      after: { status: "reviewed" },
      reason,
    });
    return true;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
