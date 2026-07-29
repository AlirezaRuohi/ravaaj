import {
  claimNextMediaProcessingJob,
  failMediaProcessingJob,
  mediaWorkerId,
} from "@/lib/media/processing-queue";
import {
  MediaJobError,
  runMediaProcessingJob,
} from "@/lib/media/process-media-job";
import { reportOperationalError } from "@/lib/observability/operations";
import { recordMediaMetric } from "@/lib/media/metrics";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";

function bounded(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

const concurrency = bounded("MEDIA_WORKER_CONCURRENCY", 2, 1, 4);
const pollMs = bounded("MEDIA_WORKER_POLL_MS", 1500, 250, 30_000);
const once = process.argv.includes("--once");
const workerBase = mediaWorkerId();
let stopping = false;

async function heartbeat() {
  const now = new Date();
  await prisma.maintenanceCheckpoint.upsert({
    where: { job: "media-processing-worker" },
    create: {
      job: "media-processing-worker",
      status: "healthy",
      startedAt: now,
      completedAt: now,
      metadata: {
        workerId: workerBase,
        concurrency,
      } as Prisma.InputJsonValue,
    },
    update: {
      status: "healthy",
      completedAt: now,
      metadata: {
        workerId: workerBase,
        concurrency,
      } as Prisma.InputJsonValue,
    },
  });
}

process.on("SIGTERM", () => {
  stopping = true;
});
process.on("SIGINT", () => {
  stopping = true;
});

await heartbeat();
const heartbeatTimer = setInterval(() => {
  void heartbeat();
}, 30_000);
heartbeatTimer.unref();

async function work(slot: number) {
  const workerId = `${workerBase}:${slot}`;
  do {
    const job = await claimNextMediaProcessingJob({ workerId });
    if (!job) {
      if (once || stopping) return;
      await new Promise((resolve) => setTimeout(resolve, pollMs));
      continue;
    }
    try {
      await runMediaProcessingJob({ job, workerId });
    } catch (error) {
      const mediaError =
        error instanceof MediaJobError
          ? error
          : new MediaJobError(
              error instanceof Error ? error.message : String(error),
              true,
            );
      const failed = await failMediaProcessingJob({
        job,
        workerId,
        error: mediaError,
        retryable: mediaError.retryable,
        updateSession: !mediaError.sessionHandled,
      });
      const lower = mediaError.message.toLowerCase();
      await recordMediaMetric({
        name: lower.includes("ffmpeg") || lower.includes("ffprobe")
          ? "ffmpeg_failure"
          : lower.includes("sharp") || lower.includes("image")
            ? "sharp_failure"
            : "processing_failure",
        userId: job.userId,
        sessionId: job.sessionId,
        metadata: {
          attempts: job.attempts,
          retryable: failed.retryable,
        },
      });
      await reportOperationalError("media:processing-worker", mediaError, {
        jobId: job.id,
        sessionId: job.sessionId,
        attempts: job.attempts,
        retryable: failed.retryable,
      });
    }
  } while (!stopping);
}

await Promise.all(Array.from({ length: concurrency }, (_, index) => work(index)));
clearInterval(heartbeatTimer);
await prisma.$disconnect();
