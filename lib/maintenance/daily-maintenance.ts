import { dispatchServiceNotification, SERVICE_NOTIFICATION_JOB } from "@/lib/services/notification-outbox";
import { Prisma, type BackgroundJob } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { pruneSecurityActivity } from "@/lib/observability/security-activity";
import { cleanupOrphanMediaAssets } from "@/lib/admin/media-management";
import { expireStaleApprovalRequests } from "@/lib/admin/approval-service";
import { runDueProductSchedules } from "@/lib/admin/product-management";
import { runProductAnalyticsAggregation } from "@/lib/product-analytics/aggregation";
import { runCampaignLifecycle } from "@/lib/data/campaign-lifecycle";
import { runLaunchReminderDelivery } from "@/lib/data/launch-reminder-delivery";
import { runNewsletterCampaignDelivery } from "@/lib/data/newsletter-delivery";
import { runWeeklyUserDigest } from "@/lib/data/weekly-user-digest";
import { isWeeklyUserDigestEnabled } from "@/lib/config/weekly-user-digest";
import { runGrowthToolsMaintenance } from "@/lib/revenue/performance-alerts";
import { drainNotificationDispatch } from "@/lib/notifications/worker";
import { runPlusNotificationMaintenance } from "@/lib/notifications/phase4-events";
import { releaseExpiredWalletReservations } from "@/lib/wallet/service";
import {
  claimNextBackgroundJob,
  completeBackgroundJob,
  countPendingBackgroundJobs,
  enqueueBackgroundJob,
  failBackgroundJob,
  pruneBackgroundJobs,
} from "@/lib/jobs/background-queue";
import { reconcileBrokenMediaReferences } from "@/lib/media/reconcile";
import { sweepIncomingMedia } from "@/lib/media/incoming-sweep";
import { enforceMediaRetentionPolicy } from "@/lib/media/retention";
import { reportOperationalError } from "@/lib/observability/operations";
import {
  capturePublicSystemStatus,
  prunePublicStatusSnapshots,
} from "@/lib/observability/public-system-status";
import {
  DAILY_MAINTENANCE_JOB as CHECKPOINT_JOB,
  ensureDailyMaintenanceCheckpoint,
} from "@/lib/maintenance/checkpoint";

const DEFAULT_RUNTIME_MS = 50_000;
const LEASE_STALE_MS = 15 * 60_000;
const MIN_RELEASE_BUDGET_MS = 1_500;

type JsonObject = Record<string, unknown>;

type DailyCheckpoint = {
  campaignNearEndCursor: string | null;
  campaignReconcileCursor: string | null;
  mediaCursor: string | null;
  productScheduleCursor: string | null;
  productAnalyticsDateCursor: string | null;
};

type DailyTaskResult = {
  ok: boolean;
  skipped?: boolean;
  attempts?: number;
  result?: unknown;
  error?: string;
};

const JOBS = ([
  { type: SERVICE_NOTIFICATION_JOB, name: "serviceRequestEmail", priority: 140, budgetMs: 10_500 },
  { type: "maintenance.notification-dispatch", name: "notificationDispatch", priority: 130, budgetMs: 10_000 },
  { type: "maintenance.plus-notifications", name: "plusNotifications", priority: 125, budgetMs: 6_000 },
  { type: "maintenance.status-snapshot", name: "statusSnapshot", priority: 120, budgetMs: 10_000 },
  { type: "maintenance.incoming-media-sweep", name: "incomingMediaSweep", priority: 110, budgetMs: 6_000 },
  { type: "maintenance.product-schedules", name: "productSchedules", priority: 105, budgetMs: 8_000 },
  { type: "maintenance.product-analytics-aggregation", name: "productAnalyticsAggregation", priority: 103, budgetMs: 8_000 },
  { type: "maintenance.growth-tools", name: "growthTools", priority: 102, budgetMs: 8_000 },
  { type: "maintenance.approval-expiry", name: "approvalExpiry", priority: 100, budgetMs: 4_000 },
  { type: "maintenance.wallet-reservations", name: "walletReservations", priority: 95, budgetMs: 4_000 },
  { type: "maintenance.campaign-lifecycle", name: "campaignLifecycle", priority: 90, budgetMs: 14_000 },
  { type: "maintenance.launch-reminders", name: "launchReminders", priority: 80, budgetMs: 7_000 },
  { type: "maintenance.newsletter-delivery", name: "newsletterDelivery", priority: 70, budgetMs: 7_000 },
  { type: "maintenance.weekly-user-digest", name: "weeklyUserDigest", priority: 65, budgetMs: 7_000 },
  { type: "maintenance.media-reconcile", name: "mediaReconcile", priority: 60, budgetMs: 6_000 },
  { type: "maintenance.orphan-cleanup", name: "orphanCleanup", priority: 50, budgetMs: 5_000 },
  { type: "maintenance.media-retention", name: "mediaRetention", priority: 45, budgetMs: 5_000 },
  { type: "maintenance.job-prune", name: "jobPrune", priority: 10, budgetMs: 2_000 },
] as const).filter((job) => job.type !== "maintenance.weekly-user-digest" || isWeeklyUserDigestEnabled());

type DailyJobType = (typeof JOBS)[number]["type"];

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function textOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function checkpointFromJson(value: unknown): DailyCheckpoint {
  const data = object(value);
  return {
    campaignNearEndCursor: textOrNull(data.campaignNearEndCursor),
    campaignReconcileCursor: textOrNull(data.campaignReconcileCursor),
    mediaCursor: textOrNull(data.mediaCursor),
    productScheduleCursor: textOrNull(data.productScheduleCursor),
    productAnalyticsDateCursor: textOrNull(data.productAnalyticsDateCursor),
  };
}

function boundedEnv(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

function errorText(error: unknown) {
  return error instanceof Error
    ? error.message.slice(0, 1000)
    : String(error).slice(0, 1000);
}

function jobName(type: string) {
  return JOBS.find((job) => job.type === type)?.name ?? type;
}

function jobBudget(type: string) {
  return JOBS.find((job) => job.type === type)?.budgetMs ?? 3_000;
}

async function acquireLease(scheduledFor?: Date) {
  const existing = await ensureDailyMaintenanceCheckpoint();
  const leaseId = crypto.randomUUID();
  const startedAt = new Date();
  const staleBefore = new Date(startedAt.getTime() - LEASE_STALE_MS);
  const claimed = await prisma.maintenanceCheckpoint.updateMany({
    where: {
      id: existing.id,
      OR: [{ status: { not: "running" } }, { updatedAt: { lt: staleBefore } }],
      ...(scheduledFor && { NOT: { status: "healthy", completedAt: { gte: scheduledFor } } }),
    },
    data: {
      status: "running",
      leaseId,
      startedAt,
      completedAt: null,
      durationMs: null,
      errors: Prisma.JsonNull,
      taskResults: Prisma.JsonNull,
      metadata: {
        ...object(existing.metadata),
        workerVersion: 3,
        lastLeaseAcquiredAt: startedAt.toISOString(),
      } as Prisma.InputJsonValue,
    },
  });
  if (!claimed.count) return null;
  const leased = await prisma.maintenanceCheckpoint.findUniqueOrThrow({
    where: { id: existing.id },
  });
  return {
    id: leased.id,
    leaseId,
    startedAt,
    checkpoint: checkpointFromJson(leased.cursors),
  };
}

async function persistCheckpointCursors(
  lease: { id: string; leaseId: string },
  checkpoint: DailyCheckpoint,
) {
  const updated = await prisma.maintenanceCheckpoint.updateMany({
    where: { id: lease.id, leaseId: lease.leaseId, status: "running" },
    data: { cursors: checkpoint as unknown as Prisma.InputJsonValue },
  });
  if (!updated.count) {
    throw new Error("Maintenance lease was lost while persisting cursors");
  }
}

async function enqueueDailyMaintenanceJobs(now: Date) {
  const runKey = now.toISOString().slice(0, 10);
  await Promise.all(
    JOBS.filter((job) => job.type !== SERVICE_NOTIFICATION_JOB).map((job) =>
      enqueueBackgroundJob({
        type: job.type,
        dedupeKey: `${CHECKPOINT_JOB}:${runKey}:${job.type}`,
        payload: { runKey, scheduledAt: now.toISOString() },
        priority: job.priority,
        maxAttempts: 3,
      }),
    ),
  );
}

async function executeDailyJob(input: {
  job: BackgroundJob;
  now: Date;
  deadlineAt: number;
  lease: { id: string; leaseId: string };
  checkpoint: DailyCheckpoint;
}) {
  const { job, now, deadlineAt, lease, checkpoint } = input;
  switch (job.type as DailyJobType) {
    case SERVICE_NOTIFICATION_JOB: {
      const requestId = object(job.payload).requestId;
      if (typeof requestId !== "string") throw new Error("Service notification job has no request ID");
      return dispatchServiceNotification(requestId, deadlineAt);
    }
    case "maintenance.notification-dispatch":
      return drainNotificationDispatch({
        maxJobs: boundedEnv("DAILY_CRON_NOTIFICATION_LIMIT", 100, 1, 500),
        runtimeMs: Math.max(500, Math.min(9_000, deadlineAt - Date.now())),
        workerId: `notification-daily:${job.id}`,
      });
    case "maintenance.plus-notifications":
      return runPlusNotificationMaintenance(now);
    case "maintenance.status-snapshot": {
      const status = await capturePublicSystemStatus();
      const [prunedSnapshots, prunedSecurityActivity] = await Promise.all([
        prunePublicStatusSnapshots(now), pruneSecurityActivity(now),
      ]);
      return {
        status: status.status,
        checkedAt: status.checkedAt,
        responseTimeMs: status.responseTimeMs,
        prunedSnapshots,
        prunedSecurityActivity,
      };
    }
    case "maintenance.incoming-media-sweep":
      return sweepIncomingMedia({
        limit: boundedEnv("DAILY_CRON_INCOMING_MEDIA_LIMIT", 250, 1, 1000),
        deadlineAt,
      });
    case "maintenance.product-schedules": {
      const result = await runDueProductSchedules(now, {
        cursor: checkpoint.productScheduleCursor,
        batchSize: boundedEnv("DAILY_CRON_PRODUCT_SCHEDULE_BATCH_SIZE", 100, 10, 250),
        maxScanned: boundedEnv("DAILY_CRON_PRODUCT_SCHEDULE_SCAN_LIMIT", 10000, 100, 20000),
        deadlineAt,
      });
      checkpoint.productScheduleCursor = result.checkpoint.cursor;
      await persistCheckpointCursors(lease, checkpoint);
      return result;
    }
    case "maintenance.product-analytics-aggregation": {
      const result = await runProductAnalyticsAggregation(now, {
        cursor: checkpoint.productAnalyticsDateCursor,
        maxDays: boundedEnv("DAILY_CRON_PRODUCT_ANALYTICS_DAYS", 7, 1, 31),
        deadlineAt,
      });
      checkpoint.productAnalyticsDateCursor = result.checkpoint.cursor;
      await persistCheckpointCursors(lease, checkpoint);
      return result;
    }
    case "maintenance.growth-tools":
      return runGrowthToolsMaintenance(now, {
        limit: boundedEnv("DAILY_CRON_GROWTH_ALERT_LIMIT", 40, 1, 100),
        deadlineAt,
      });
    case "maintenance.wallet-reservations":
      return releaseExpiredWalletReservations({
        now,
        limit: boundedEnv("DAILY_CRON_WALLET_RESERVATION_LIMIT", 50, 1, 200),
        deadlineAt,
      });
    case "maintenance.campaign-lifecycle": {
      const result = await runCampaignLifecycle(now, {
        maxScheduled: boundedEnv("DAILY_CRON_SCHEDULED_LIMIT", 25, 1, 100),
        maxEndingSoon: boundedEnv("DAILY_CRON_ENDING_SOON_LIMIT", 25, 1, 100),
        maxExpired: boundedEnv("DAILY_CRON_EXPIRED_LIMIT", 20, 1, 100),
        maxReconciled: boundedEnv("DAILY_CRON_RECONCILE_LIMIT", 30, 1, 200),
        nearEndCursor: checkpoint.campaignNearEndCursor,
        reconcileCursor: checkpoint.campaignReconcileCursor,
        deadlineAt,
      });
      checkpoint.campaignNearEndCursor = result.checkpoint.nearEndCursor;
      checkpoint.campaignReconcileCursor = result.checkpoint.reconcileCursor;
      await persistCheckpointCursors(lease, checkpoint);
      return result;
    }
    case "maintenance.launch-reminders":
      return runLaunchReminderDelivery(now, {
        deadlineAt,
        batchSize: boundedEnv("LAUNCH_REMINDER_BATCH_SIZE", 20, 1, 50),
      });
    case "maintenance.newsletter-delivery":
      return runNewsletterCampaignDelivery(now, {
        deadlineAt,
        batchSize: boundedEnv("NEWSLETTER_DELIVERY_BATCH_SIZE", 12, 1, 40),
      });
    case "maintenance.weekly-user-digest":
      return runWeeklyUserDigest(now, {
        deadlineAt,
        limit: boundedEnv("WEEKLY_USER_DIGEST_LIMIT", 100, 1, 300),
      });
    case "maintenance.media-reconcile": {
      const result = await reconcileBrokenMediaReferences({
        limit: boundedEnv("DAILY_CRON_MEDIA_RECONCILE_LIMIT", 20, 1, 100),
        mediaCursor: checkpoint.mediaCursor,
        deadlineAt,
      });
      checkpoint.mediaCursor = result.checkpoint.mediaCursor;
      await persistCheckpointCursors(lease, checkpoint);
      return result;
    }
    case "maintenance.approval-expiry":
      return expireStaleApprovalRequests({
        limit: boundedEnv("DAILY_CRON_APPROVAL_EXPIRY_LIMIT", 50, 1, 200),
        deadlineAt,
      });
    case "maintenance.orphan-cleanup":
      return cleanupOrphanMediaAssets({
        olderThanHours: boundedEnv("ORPHAN_MEDIA_MAX_AGE_HOURS", 168, 24, 720),
        limit: boundedEnv("DAILY_CRON_ORPHAN_LIMIT", 25, 1, 100),
        deadlineAt,
      });
    case "maintenance.media-retention":
      return enforceMediaRetentionPolicy({
        limit: boundedEnv("DAILY_CRON_MEDIA_RETENTION_LIMIT", 25, 1, 100),
        deadlineAt,
      });
    case "maintenance.job-prune":
      return { deleted: await pruneBackgroundJobs({ limit: 200 }) };
    default:
      throw new Error(`Unsupported daily maintenance job: ${job.type}`);
  }
}

export async function runDailyMaintenance(scheduledFor?: Date) {
  const lease = await acquireLease(scheduledFor);
  if (!lease) {
    return {
      ok: true,
      skipped: true,
      status: "already-running",
      tasks: {},
    };
  }

  const runtimeMs = boundedEnv(
    "DAILY_CRON_RUNTIME_MS",
    DEFAULT_RUNTIME_MS,
    15_000,
    55_000,
  );
  const executionStartedAt = Date.now();
  const deadlineAt = executionStartedAt + runtimeMs;
  const workerId = `daily-maintenance:${lease.leaseId}`;
  const allowedTypes = JOBS.map((job) => job.type);
  const tasks: Record<string, DailyTaskResult> = {};
  const errors: Array<{ name: string; error: string }> = [];
  const checkpoint = { ...lease.checkpoint };

  try {
    await enqueueDailyMaintenanceJobs(new Date());

    for (let processed = 0; processed < JOBS.length + 3; processed += 1) {
      if (Date.now() >= deadlineAt - MIN_RELEASE_BUDGET_MS) break;
      const job = await claimNextBackgroundJob({ workerId, allowedTypes });
      if (!job) break;
      const name = jobName(job.type);
      const taskDeadline = Math.min(
        deadlineAt - MIN_RELEASE_BUDGET_MS,
        Date.now() + jobBudget(job.type),
      );
      try {
        const result = await executeDailyJob({
          job,
          now: new Date(),
          deadlineAt: taskDeadline,
          lease,
          checkpoint,
        });
        const completed = await completeBackgroundJob({ id: job.id, workerId, result });
        if (!completed.count) throw new Error("Background job lock was lost before completion");
        tasks[name] = { ok: true, attempts: job.attempts, result };
      } catch (error) {
        const message = errorText(error);
        await failBackgroundJob({ job, workerId, error, retryDelaySeconds: 5 });
        await reportOperationalError(`cron:daily-maintenance:${name}`, error, {
          jobId: job.id,
          attempts: job.attempts,
        });
        tasks[name] = { ok: false, attempts: job.attempts, error: message };
        errors.push({ name, error: message });
      }
    }

    const pendingJobs = await countPendingBackgroundJobs(allowedTypes);
    const finishedAt = new Date();
    const status = errors.length
      ? "partial"
      : pendingJobs > 0
        ? "budget-limited"
        : "healthy";
    const released = await prisma.maintenanceCheckpoint.updateMany({
      where: { id: lease.id, leaseId: lease.leaseId, status: "running" },
      data: {
        status,
        leaseId: null,
        completedAt: finishedAt,
        durationMs: finishedAt.getTime() - lease.startedAt.getTime(),
        cursors: checkpoint as unknown as Prisma.InputJsonValue,
        taskResults: tasks as unknown as Prisma.InputJsonValue,
        errors: errors as unknown as Prisma.InputJsonValue,
        metadata: {
          workerVersion: 3,
          pendingJobs,
          lastWorkerId: workerId,
        } as Prisma.InputJsonValue,
      },
    });
    if (!released.count) {
      await reportOperationalError(
        "cron:daily-maintenance:lease",
        new Error("Cron lease changed before completion"),
        { leaseId: lease.leaseId },
      );
    }

    return {
      ok: errors.length === 0,
      skipped: false,
      status,
      durationMs: finishedAt.getTime() - lease.startedAt.getTime(),
      checkpoint,
      pendingJobs,
      tasks,
      errors,
    };
  } catch (error) {
    const finishedAt = new Date();
    const message = errorText(error);
    await prisma.maintenanceCheckpoint.updateMany({
      where: { id: lease.id, leaseId: lease.leaseId, status: "running" },
      data: {
        status: "failed",
        leaseId: null,
        completedAt: finishedAt,
        durationMs: finishedAt.getTime() - lease.startedAt.getTime(),
        cursors: checkpoint as unknown as Prisma.InputJsonValue,
        taskResults: tasks as unknown as Prisma.InputJsonValue,
        errors: [{ name: "orchestrator", error: message }] as unknown as Prisma.InputJsonValue,
      },
    }).catch(() => undefined);
    throw error;
  }
}
