import crypto from "crypto";
import { Prisma, type MediaProcessingJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  failUploadSession,
  markUploadSessionProcessing,
  markUploadSessionQueued,
} from "@/lib/media/upload-session";

const STALE_LOCK_MS = 10 * 60_000;

function errorText(error: unknown) {
  return error instanceof Error
    ? error.message.slice(0, 2000)
    : String(error).slice(0, 2000);
}

export async function enqueueMediaProcessingJob(input: {
  sessionId: string;
  userId: string;
}) {
  const job = await prisma.$transaction(
    async (tx) => {
      const session = await tx.mediaUploadSession.findUnique({
        where: { id: input.sessionId },
        select: { userId: true, status: true },
      });
      if (!session || session.userId !== input.userId) return null;
      if (!["uploaded", "queued"].includes(session.status)) return null;
      const row = await tx.mediaProcessingJob.upsert({
        where: { sessionId: input.sessionId },
        create: {
          sessionId: input.sessionId,
          userId: input.userId,
          status: "queued",
          maxAttempts: Math.min(
            5,
            Math.max(1, Number(process.env.MEDIA_PROCESSING_MAX_ATTEMPTS) || 3),
          ),
        },
        // Retry/finalize is idempotent: it never creates a second job.
        update: {},
      });
      await tx.mediaUploadSession.updateMany({
        where: { id: input.sessionId, status: { in: ["uploaded", "queued"] } },
        data: { status: "queued", queuedAt: new Date() },
      });
      return row;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (job) await markUploadSessionQueued(input.sessionId);
  return job;
}

export async function claimNextMediaProcessingJob(input: {
  workerId: string;
  now?: Date;
}): Promise<MediaProcessingJob | null> {
  const now = input.now ?? new Date();
  const staleBefore = new Date(now.getTime() - STALE_LOCK_MS);
  const job = await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('media-processing-jobs'))`;
      for (let inspected = 0; inspected < 5; inspected += 1) {
        const candidate = await tx.mediaProcessingJob.findFirst({
          where: {
            runAt: { lte: now },
            OR: [
              { status: "queued" },
              { status: "processing", lockedAt: { lt: staleBefore } },
            ],
          },
          orderBy: [{ runAt: "asc" }, { createdAt: "asc" }],
        });
        if (!candidate) return null;
        if (candidate.attempts >= candidate.maxAttempts) {
          await tx.mediaProcessingJob.update({
            where: { id: candidate.id },
            data: {
              status: "dead_letter",
              finishedAt: now,
              lockedAt: null,
              lockedBy: null,
              lastError: candidate.lastError ?? "stale_lock_after_max_attempts",
            },
          });
          await tx.mediaUploadSession.updateMany({
            where: { id: candidate.sessionId, status: { not: "completed" } },
            data: {
              status: "failed",
              failedAt: now,
              errorCode: "processing_dead_letter",
              errorMessage: candidate.lastError ?? "پردازش پس از چند تلاش ناموفق بود.",
            },
          });
          continue;
        }
        const claimed = await tx.mediaProcessingJob.updateMany({
          where: {
            id: candidate.id,
            OR: [
              { status: "queued" },
              { status: "processing", lockedAt: { lt: staleBefore } },
            ],
          },
          data: {
            status: "processing",
            attempts: { increment: 1 },
            lockedAt: now,
            lockedBy: input.workerId,
            startedAt: candidate.startedAt ?? now,
            finishedAt: null,
            lastError: null,
          },
        });
        if (!claimed.count) continue;
        return tx.mediaProcessingJob.findUnique({ where: { id: candidate.id } });
      }
      return null;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (job) await markUploadSessionProcessing(job.sessionId);
  return job;
}

export async function completeMediaProcessingJob(input: {
  job: MediaProcessingJob;
  workerId: string;
  result: Record<string, unknown>;
}) {
  const now = new Date();
  return prisma.mediaProcessingJob.updateMany({
    where: {
      id: input.job.id,
      status: "processing",
      lockedBy: input.workerId,
    },
    data: {
      status: "completed",
      result: input.result as Prisma.InputJsonValue,
      finishedAt: now,
      durationMs: input.job.startedAt
        ? Math.max(0, now.getTime() - input.job.startedAt.getTime())
        : null,
      lockedAt: null,
      lockedBy: null,
      lastError: null,
    },
  });
}

export async function failMediaProcessingJob(input: {
  job: MediaProcessingJob;
  workerId: string;
  error: unknown;
  retryable?: boolean;
  updateSession?: boolean;
}) {
  const now = new Date();
  const retryable =
    input.retryable !== false && input.job.attempts < input.job.maxAttempts;
  const delaySeconds = Math.min(
    15 * 60,
    20 * 2 ** Math.max(0, input.job.attempts - 1),
  );
  const status = retryable ? "queued" : "dead_letter";
  const message = errorText(input.error);
  const updated = await prisma.mediaProcessingJob.updateMany({
    where: {
      id: input.job.id,
      status: "processing",
      lockedBy: input.workerId,
    },
    data: {
      status,
      runAt: retryable
        ? new Date(now.getTime() + delaySeconds * 1000)
        : input.job.runAt,
      finishedAt: retryable ? null : now,
      durationMs:
        !retryable && input.job.startedAt
          ? Math.max(0, now.getTime() - input.job.startedAt.getTime())
          : null,
      lockedAt: null,
      lockedBy: null,
      lastError: message,
    },
  });
  if (updated.count && !retryable && input.updateSession !== false) {
    await failUploadSession({
      id: input.job.sessionId,
      code: "processing_dead_letter",
      message: "پردازش فایل پس از چند تلاش ناموفق بود.",
    });
  }
  return { updated: updated.count === 1, retryable, status };
}

export function mediaWorkerId() {
  return `media-worker:${process.env.HOSTNAME || "local"}:${process.pid}:${crypto.randomUUID()}`;
}
