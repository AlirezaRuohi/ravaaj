import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { cleanupOrphanMediaAssets } from "@/lib/admin/media-management";
import { expireStaleApprovalRequests } from "@/lib/admin/approval-service";
import { runCampaignLifecycle } from "@/lib/data/campaign-lifecycle";
import { runLaunchReminderDelivery } from "@/lib/data/launch-reminder-delivery";
import { reconcileBrokenMediaReferences } from "@/lib/media/reconcile";
import { reportOperationalError } from "@/lib/observability/operations";
import { runNewsletterCampaignDelivery } from "@/lib/data/newsletter-delivery";

const ENTITY = "cronCheckpoints";
const RECORD_ID = "daily-maintenance";
const DEFAULT_RUNTIME_MS = 50_000;
const LEASE_STALE_MS = 15 * 60_000;

type JsonObject = Record<string, unknown>;

type DailyCheckpoint = {
  campaignNearEndCursor: string | null;
  campaignReconcileCursor: string | null;
  mediaCursor: string | null;
};

type DailyTaskResult = {
  ok: boolean;
  skipped?: boolean;
  result?: unknown;
  error?: string;
};

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function textOrNull(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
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

async function ensureCheckpointRecord() {
  return prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: ENTITY, recordId: RECORD_ID } },
    create: {
      entity: ENTITY,
      recordId: RECORD_ID,
      status: "idle",
      data: {
        id: RECORD_ID,
        campaignNearEndCursor: null,
        campaignReconcileCursor: null,
        mediaCursor: null,
      },
    },
    update: {},
  });
}

async function acquireLease() {
  const existing = await ensureCheckpointRecord();
  const leaseId = crypto.randomUUID();
  const startedAt = new Date();
  const staleBefore = new Date(startedAt.getTime() - LEASE_STALE_MS);
  const previousData = object(existing.data);
  const claimed = await prisma.adminRecord.updateMany({
    where: {
      id: existing.id,
      OR: [{ status: { not: "running" } }, { updatedAt: { lt: staleBefore } }],
    },
    data: {
      status: "running",
      data: {
        ...previousData,
        leaseId,
        startedAt: startedAt.toISOString(),
        status: "running",
      } as Prisma.InputJsonValue,
    },
  });
  if (!claimed.count) return null;
  const leased = await prisma.adminRecord.findUniqueOrThrow({
    where: { id: existing.id },
    select: { id: true, data: true, updatedAt: true },
  });
  const data = object(leased.data);
  const checkpoint: DailyCheckpoint = {
    campaignNearEndCursor: textOrNull(data.campaignNearEndCursor),
    campaignReconcileCursor: textOrNull(data.campaignReconcileCursor),
    mediaCursor: textOrNull(data.mediaCursor),
  };
  return {
    id: leased.id,
    leaseId,
    leaseUpdatedAt: leased.updatedAt,
    startedAt,
    previousData: data,
    checkpoint,
  };
}

async function runTask<T>(
  name: string,
  deadlineAt: number,
  task: () => Promise<T>,
): Promise<DailyTaskResult> {
  if (Date.now() >= deadlineAt) {
    return { ok: true, skipped: true, result: { reason: "runtime_budget" } };
  }
  try {
    return { ok: true, result: await task() };
  } catch (error) {
    await reportOperationalError(`cron:daily-maintenance:${name}`, error);
    return { ok: false, error: errorText(error) };
  }
}

export async function runDailyMaintenance() {
  const lease = await acquireLease();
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
  // Each queue gets its own slice. The earlier/heavier jobs cannot consume the
  // whole Vercel Free execution and starve approval expiry or orphan cleanup.
  const campaignDeadline = Math.min(deadlineAt - 15_000, executionStartedAt + Math.floor(runtimeMs * 0.38));
  const reminderDeadline = Math.min(deadlineAt - 10_000, executionStartedAt + Math.floor(runtimeMs * 0.58));
  const newsletterDeadline = Math.min(deadlineAt - 7_500, executionStartedAt + Math.floor(runtimeMs * 0.70));
  const mediaDeadline = Math.min(deadlineAt - 5_000, executionStartedAt + Math.floor(runtimeMs * 0.82));
  const approvalDeadline = Math.min(deadlineAt - 2_500, executionStartedAt + Math.floor(runtimeMs * 0.92));
  const tasks: Record<string, DailyTaskResult> = {};
  let checkpoint = { ...lease.checkpoint };

  tasks.campaignLifecycle = await runTask(
    "campaign-lifecycle",
    campaignDeadline,
    async () => {
      const result = await runCampaignLifecycle(new Date(), {
        maxScheduled: boundedEnv("DAILY_CRON_SCHEDULED_LIMIT", 25, 1, 100),
        maxEndingSoon: boundedEnv("DAILY_CRON_ENDING_SOON_LIMIT", 25, 1, 100),
        maxExpired: boundedEnv("DAILY_CRON_EXPIRED_LIMIT", 20, 1, 100),
        maxReconciled: boundedEnv("DAILY_CRON_RECONCILE_LIMIT", 30, 1, 200),
        nearEndCursor: checkpoint.campaignNearEndCursor,
        reconcileCursor: checkpoint.campaignReconcileCursor,
        deadlineAt: campaignDeadline,
      });
      checkpoint = {
        ...checkpoint,
        campaignNearEndCursor: result.checkpoint.nearEndCursor,
        campaignReconcileCursor: result.checkpoint.reconcileCursor,
      };
      return result;
    },
  );

  tasks.launchReminders = await runTask(
    "launch-reminders",
    reminderDeadline,
    () => runLaunchReminderDelivery(new Date(), {
      deadlineAt: reminderDeadline,
      batchSize: boundedEnv("LAUNCH_REMINDER_BATCH_SIZE", 20, 1, 50),
    }),
  );

  tasks.newsletterDelivery = await runTask(
    "newsletter-delivery",
    newsletterDeadline,
    () => runNewsletterCampaignDelivery(new Date(), {
      deadlineAt: newsletterDeadline,
      batchSize: boundedEnv("NEWSLETTER_DELIVERY_BATCH_SIZE", 12, 1, 40),
    }),
  );

  tasks.mediaReconcile = await runTask(
    "media-reconcile",
    mediaDeadline,
    async () => {
      const result = await reconcileBrokenMediaReferences({
        limit: boundedEnv("DAILY_CRON_MEDIA_RECONCILE_LIMIT", 20, 1, 100),
        mediaCursor: checkpoint.mediaCursor,
        deadlineAt: mediaDeadline,
      });
      checkpoint = {
        ...checkpoint,
        mediaCursor: result.checkpoint.mediaCursor,
      };
      return result;
    },
  );

  tasks.approvalExpiry = await runTask(
    "approval-expiry",
    approvalDeadline,
    () => expireStaleApprovalRequests({
      limit: boundedEnv("DAILY_CRON_APPROVAL_EXPIRY_LIMIT", 50, 1, 200),
      deadlineAt: approvalDeadline,
    }),
  );

  tasks.orphanCleanup = await runTask(
    "orphan-cleanup",
    deadlineAt,
    () =>
      cleanupOrphanMediaAssets({
        olderThanHours: boundedEnv("ORPHAN_MEDIA_MAX_AGE_HOURS", 168, 24, 720),
        limit: boundedEnv("DAILY_CRON_ORPHAN_LIMIT", 25, 1, 100),
        deadlineAt,
      }),
  );

  const finishedAt = new Date();
  const errors = Object.entries(tasks)
    .filter(([, value]) => !value.ok)
    .map(([name, value]) => ({ name, error: value.error }));
  const skippedTasks = Object.entries(tasks)
    .filter(([, value]) => value.skipped)
    .map(([name]) => name);
  const status = errors.length ? "partial" : skippedTasks.length ? "budget-limited" : "healthy";
  const nextData = {
    ...lease.previousData,
    ...checkpoint,
    leaseId: null,
    status,
    lastStartedAt: lease.startedAt.toISOString(),
    lastCompletedAt: finishedAt.toISOString(),
    lastDurationMs: finishedAt.getTime() - lease.startedAt.getTime(),
    lastTasks: tasks,
    lastErrors: errors,
    skippedTasks,
  } as Prisma.InputJsonValue;

  const released = await prisma.adminRecord.updateMany({
    where: {
      id: lease.id,
      status: "running",
      updatedAt: lease.leaseUpdatedAt,
    },
    data: { status, data: nextData },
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
    tasks,
    errors,
  };
}
