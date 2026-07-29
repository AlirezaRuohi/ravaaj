import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function recordMediaMetric(input: {
  name: string;
  userId?: string;
  ipAddress?: string;
  sessionId?: string;
  value?: number;
  metadata?: Record<string, unknown>;
}) {
  const ipHash = input.ipAddress
    ? crypto.createHash("sha256").update(input.ipAddress).digest("hex")
    : null;
  await prisma.mediaMetricEvent
    .create({
      data: {
        name: input.name.slice(0, 80),
        userId: input.userId || null,
        ipHash,
        sessionId: input.sessionId || null,
        value: Math.max(1, Math.floor(input.value ?? 1)),
        metadata: input.metadata
          ? (input.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    })
    .catch(() => undefined);
}

export async function mediaMetricsSnapshot(input: {
  since: Date;
  topLimit?: number;
}) {
  const topLimit = Math.min(100, Math.max(1, input.topLimit ?? 20));
  const [
    sessionStatuses,
    reserved,
    committed,
    jobStatuses,
    processingDuration,
    assets,
    events,
    topUsers,
    topIps,
  ] = await Promise.all([
    prisma.mediaUploadSession.groupBy({
      by: ["status"],
      where: { createdAt: { gte: input.since } },
      _count: { _all: true },
    }),
    prisma.mediaQuotaLedger.aggregate({
      where: { createdAt: { gte: input.since } },
      _sum: { reservedBytes: true },
    }),
    prisma.mediaQuotaLedger.aggregate({
      where: { status: "committed", committedAt: { gte: input.since } },
      _sum: { committedBytes: true },
    }),
    prisma.mediaProcessingJob.groupBy({
      by: ["status"],
      where: { createdAt: { gte: input.since } },
      _count: { _all: true },
    }),
    prisma.mediaProcessingJob.aggregate({
      where: {
        status: "completed",
        finishedAt: { gte: input.since },
      },
      _avg: { durationMs: true },
      _max: { durationMs: true },
    }),
    prisma.mediaAsset.groupBy({
      by: ["storageAccess"],
      where: { deletedAt: null },
      _count: { _all: true },
      _sum: { size: true },
    }),
    prisma.mediaMetricEvent.groupBy({
      by: ["name"],
      where: { createdAt: { gte: input.since } },
      _sum: { value: true },
    }),
    prisma.mediaQuotaLedger.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: input.since } },
      _count: { _all: true },
      _sum: { reservedBytes: true, committedBytes: true },
      orderBy: { _sum: { reservedBytes: "desc" } },
      take: topLimit,
    }),
    prisma.mediaQuotaLedger.groupBy({
      by: ["ipHash"],
      where: { createdAt: { gte: input.since } },
      _count: { _all: true },
      _sum: { reservedBytes: true, committedBytes: true },
      orderBy: { _sum: { reservedBytes: "desc" } },
      take: topLimit,
    }),
  ]);
  return {
    since: input.since.toISOString(),
    generatedAt: new Date().toISOString(),
    sessions: Object.fromEntries(
      sessionStatuses.map((item) => [item.status, item._count._all]),
    ),
    reservedBytes: reserved._sum.reservedBytes ?? 0,
    completedBytes: committed._sum.committedBytes ?? 0,
    processingJobs: Object.fromEntries(
      jobStatuses.map((item) => [item.status, item._count._all]),
    ),
    processingDurationMs: {
      average: Math.round(processingDuration._avg.durationMs ?? 0),
      maximum: processingDuration._max.durationMs ?? 0,
    },
    storage: Object.fromEntries(
      assets.map((item) => [
        item.storageAccess,
        { files: item._count._all, bytes: item._sum.size ?? 0 },
      ]),
    ),
    events: Object.fromEntries(
      events.map((item) => [item.name, item._sum.value ?? 0]),
    ),
    topUsers,
    topIps,
  };
}
