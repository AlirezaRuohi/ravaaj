import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendSmsMessage } from "@/lib/communications/sms";
import { getPublicSiteUrl } from "@/lib/site-url";

const MAX_ATTEMPTS = 5;
const PROCESSING_STALE_MS = 10 * 60_000;

function boundedEnvNumber(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;
}

type DueReminder = {
  id: string;
  status: string;
  phone: string;
  attempts: number;
  processingAt: Date | null;
  updatedAt: Date;
  productSlug: string;
  productTitle: string;
};

export async function runLaunchReminderDelivery(
  now = new Date(),
  options: { deadlineAt?: number; batchSize?: number } = {},
) {
  const batchSize = Math.min(
    options.batchSize ?? boundedEnvNumber("LAUNCH_REMINDER_BATCH_SIZE", 20, 1, 50),
    50,
  );
  const deadlineAt = options.deadlineAt ?? Number.POSITIVE_INFINITY;
  const reminderRows = await prisma.$queryRaw<DueReminder[]>(Prisma.sql`
    SELECT
      lr.id,
      lr.status,
      lr.phone,
      lr.attempts,
      lr."processingAt",
      lr."updatedAt",
      p.slug AS "productSlug",
      p.title AS "productTitle"
    FROM launch_reminders lr
    JOIN products p ON p.slug = lr."launchKey"
    WHERE lr.status IN ('active', 'retry', 'processing')
      AND p.status IN ('approved'::"ReviewStatus", 'published'::"ReviewStatus")
      AND COALESCE(p.metadata->>'launchAt', '') ~ '^\\d{4}-\\d{2}-\\d{2}T'
      AND (p.metadata->>'launchAt')::timestamptz <= ${now}
      AND (lr."nextAttemptAt" IS NULL OR lr."nextAttemptAt" <= ${now})
    ORDER BY lr."updatedAt" ASC
    LIMIT ${batchSize}
  `);
  const result = { checked: reminderRows.length, sent: 0, failed: 0, skipped: 0 };

  async function deliverRow(row: DueReminder) {
    if (Date.now() >= deadlineAt) {
      result.skipped += 1;
      return;
    }
    const processingIsFresh =
      row.status === "processing" &&
      row.processingAt &&
      now.getTime() - row.processingAt.getTime() < PROCESSING_STALE_MS;
    if (!row.phone || row.attempts >= MAX_ATTEMPTS || processingIsFresh) {
      result.skipped += 1;
      return;
    }

    let expectedStatus = row.status;
    if (row.status === "processing") {
      const recovered = await prisma.launchReminder.updateMany({
        where: {
          id: row.id,
          status: "processing",
          updatedAt: { lte: new Date(now.getTime() - PROCESSING_STALE_MS) },
        },
        data: { status: "retry", processingAt: null },
      });
      if (!recovered.count) {
        result.skipped += 1;
        return;
      }
      expectedStatus = "retry";
    }

    const claimed = await prisma.launchReminder.updateMany({
      where: { id: row.id, status: expectedStatus },
      data: { status: "processing", processingAt: now },
    });
    if (!claimed.count) {
      result.skipped += 1;
      return;
    }

    try {
      const delivery = await sendSmsMessage(
        row.phone,
        `«${row.productTitle}» در رواج رونمایی شد.\n${getPublicSiteUrl()}/products/${encodeURIComponent(row.productSlug)}`,
      );
      await prisma.launchReminder.update({
        where: { id: row.id },
        data: {
          status: "delivered",
          attempts: row.attempts + 1,
          deliveredAt: now,
          lastAttemptAt: now,
          nextAttemptAt: null,
          lastError: null,
          processingAt: null,
          delivery: delivery as Prisma.InputJsonValue,
        },
      });
      result.sent += 1;
    } catch (error) {
      const nextAttempts = row.attempts + 1;
      const retryMinutes = Math.min(60, 2 ** nextAttempts * 5);
      await prisma.launchReminder.update({
        where: { id: row.id },
        data: {
          status: nextAttempts >= MAX_ATTEMPTS ? "failed" : "retry",
          attempts: nextAttempts,
          lastError: error instanceof Error ? error.message.slice(0, 500) : "ارسال ناموفق",
          lastAttemptAt: now,
          nextAttemptAt: nextAttempts >= MAX_ATTEMPTS ? null : new Date(now.getTime() + retryMinutes * 60_000),
          processingAt: null,
        },
      });
      result.failed += 1;
    }
  }

  let cursor = 0;
  const concurrency = Math.min(
    reminderRows.length || 1,
    boundedEnvNumber("LAUNCH_REMINDER_CONCURRENCY", 5, 1, 10),
  );
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < reminderRows.length && Date.now() < deadlineAt) {
        const row = reminderRows[cursor++];
        if (row) await deliverRow(row);
      }
    }),
  );
  return result;
}
