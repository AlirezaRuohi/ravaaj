import { Prisma, type BackgroundJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const DEFAULT_STALE_LOCK_MS = 15 * 60_000;

type JsonObject = Record<string, unknown>;

export type EnqueueBackgroundJobInput = {
  type: string;
  dedupeKey?: string | null;
  payload?: JsonObject;
  priority?: number;
  runAt?: Date;
  maxAttempts?: number;
};

function json(value: JsonObject | undefined): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

function errorText(error: unknown) {
  return error instanceof Error
    ? error.message.slice(0, 2000)
    : String(error).slice(0, 2000);
}

export async function enqueueBackgroundJob(input: EnqueueBackgroundJobInput) {
  const data = {
    type: input.type,
    dedupeKey: input.dedupeKey?.trim() || null,
    payload: json(input.payload),
    priority: Math.max(-1000, Math.min(1000, Math.trunc(input.priority ?? 0))),
    runAt: input.runAt ?? new Date(),
    maxAttempts: Math.max(1, Math.min(20, Math.trunc(input.maxAttempts ?? 3))),
  };

  if (!data.dedupeKey) {
    return prisma.backgroundJob.create({ data });
  }

  return prisma.backgroundJob.upsert({
    where: { dedupeKey: data.dedupeKey },
    create: data,
    // A dedupe hit intentionally does not resurrect a completed job. Failed
    // jobs are already requeued by failBackgroundJob while attempts remain.
    update: {},
  });
}

export async function claimNextBackgroundJob(input: {
  workerId: string;
  allowedTypes: string[];
  now?: Date;
  staleLockMs?: number;
}): Promise<BackgroundJob | null> {
  if (!input.allowedTypes.length) return null;
  const now = input.now ?? new Date();
  const staleBefore = new Date(
    now.getTime() - Math.max(60_000, input.staleLockMs ?? DEFAULT_STALE_LOCK_MS),
  );

  return prisma.$transaction(
    async (tx) => {
      // All serverless instances in this worker group share the same advisory
      // lock, preventing two instances from claiming the same row between the
      // select and conditional update.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`background-jobs:${input.workerId.split(":")[0]}`}))`;

      for (let inspected = 0; inspected < 5; inspected += 1) {
        const candidate = await tx.backgroundJob.findFirst({
          where: {
            type: { in: input.allowedTypes },
            runAt: { lte: now },
            OR: [
              { status: "queued" },
              { status: "running", lockedAt: { lt: staleBefore } },
            ],
          },
          orderBy: [
            { priority: "desc" },
            { runAt: "asc" },
            { createdAt: "asc" },
          ],
        });
        if (!candidate) return null;

        // A worker may die during the final attempt. Do not resurrect that row
        // forever when its stale lock is reclaimed.
        if (candidate.attempts >= candidate.maxAttempts) {
          await tx.backgroundJob.updateMany({
            where: { id: candidate.id, status: { in: ["queued", "running"] } },
            data: {
              status: "failed",
              finishedAt: now,
              lockedAt: null,
              lockedBy: null,
              lastError: candidate.lastError ?? "stale_lock_after_max_attempts",
            },
          });
          continue;
        }

        const claimed = await tx.backgroundJob.updateMany({
          where: {
            id: candidate.id,
            OR: [
              { status: "queued" },
              { status: "running", lockedAt: { lt: staleBefore } },
            ],
          },
          data: {
            status: "running",
            lockedAt: now,
            lockedBy: input.workerId,
            startedAt: candidate.startedAt ?? now,
            finishedAt: null,
            lastError: null,
            attempts: { increment: 1 },
          },
        });
        if (!claimed.count) continue;
        return tx.backgroundJob.findUnique({ where: { id: candidate.id } });
      }
      return null;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function completeBackgroundJob(input: {
  id: string;
  workerId: string;
  result?: unknown;
}) {
  const now = new Date();
  return prisma.backgroundJob.updateMany({
    where: { id: input.id, status: "running", lockedBy: input.workerId },
    data: {
      status: "completed",
      result: input.result === undefined
        ? Prisma.JsonNull
        : input.result as Prisma.InputJsonValue,
      finishedAt: now,
      lockedAt: null,
      lockedBy: null,
      lastError: null,
    },
  });
}

export async function failBackgroundJob(input: {
  job: BackgroundJob;
  workerId: string;
  error: unknown;
  now?: Date;
  retryDelaySeconds?: number;
}) {
  const now = input.now ?? new Date();
  const retryable = input.job.attempts < input.job.maxAttempts;
  const retryDelaySeconds = input.retryDelaySeconds === undefined
    ? Math.min(6 * 60 * 60, 30 * 2 ** Math.max(0, input.job.attempts - 1))
    : Math.max(0, Math.min(6 * 60 * 60, Math.floor(input.retryDelaySeconds)));
  return prisma.backgroundJob.updateMany({
    where: { id: input.job.id, status: "running", lockedBy: input.workerId },
    data: {
      status: retryable ? "queued" : "failed",
      runAt: retryable
        ? new Date(now.getTime() + retryDelaySeconds * 1000)
        : input.job.runAt,
      finishedAt: retryable ? null : now,
      lockedAt: null,
      lockedBy: null,
      lastError: errorText(input.error),
    },
  });
}

export async function countPendingBackgroundJobs(types: string[]) {
  if (!types.length) return 0;
  return prisma.backgroundJob.count({
    where: {
      type: { in: types },
      status: { in: ["queued", "running"] },
    },
  });
}

export async function pruneBackgroundJobs(input?: {
  completedBefore?: Date;
  failedBefore?: Date;
  limit?: number;
}) {
  const now = Date.now();
  const completedBefore = input?.completedBefore ?? new Date(now - 30 * 86_400_000);
  const failedBefore = input?.failedBefore ?? new Date(now - 90 * 86_400_000);
  const limit = Math.max(1, Math.min(1000, input?.limit ?? 200));
  const rows = await prisma.backgroundJob.findMany({
    where: {
      OR: [
        { status: "completed", finishedAt: { lt: completedBefore } },
        { status: { in: ["failed", "canceled"] }, finishedAt: { lt: failedBefore } },
      ],
    },
    select: { id: true },
    orderBy: { finishedAt: "asc" },
    take: limit,
  });
  if (!rows.length) return 0;
  const deleted = await prisma.backgroundJob.deleteMany({
    where: { id: { in: rows.map((row) => row.id) } },
  });
  return deleted.count;
}


export async function deferBackgroundJob(input: {
  id: string;
  workerId: string;
  runAt: Date;
  reason?: string;
}) {
  return prisma.backgroundJob.updateMany({
    where: { id: input.id, status: "running", lockedBy: input.workerId },
    data: {
      status: "queued",
      runAt: input.runAt,
      lockedAt: null,
      lockedBy: null,
      finishedAt: null,
      lastError: input.reason?.slice(0, 2000) ?? "deferred",
      attempts: { decrement: 1 },
    },
  });
}
