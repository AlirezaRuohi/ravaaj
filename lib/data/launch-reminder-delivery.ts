import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendSmsMessage } from "@/lib/communications/sms";

const MAX_ATTEMPTS = 5;
const PROCESSING_STALE_MS = 10 * 60_000;

function boundedEnvNumber(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

type DueReminder = {
  id: string;
  status: string | null;
  updatedAt: Date;
  data: Prisma.JsonValue;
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
      r.id,
      r.status,
      r."updatedAt",
      r.data,
      p.slug AS "productSlug",
      p.title AS "productTitle"
    FROM admin_records r
    JOIN products p ON p.slug = r.data->>'launchKey'
    WHERE r.entity = 'launchReminders'
      AND r.status IN ('active', 'retry', 'processing')
      AND p.status IN ('approved'::"ReviewStatus", 'published'::"ReviewStatus")
      AND COALESCE(p.metadata->>'launchAt', '') ~ '^\\d{4}-\\d{2}-\\d{2}T'
      AND (p.metadata->>'launchAt')::timestamptz <= ${now}
      AND (
        COALESCE(r.data->>'nextAttemptAt', '') = ''
        OR (r.data->>'nextAttemptAt')::timestamptz <= ${now}
      )
    ORDER BY r."updatedAt" ASC
    LIMIT ${batchSize}
  `);
  const result = { checked: reminderRows.length, sent: 0, failed: 0, skipped: 0 };

  async function deliverRow(row: DueReminder) {
    if (Date.now() >= deadlineAt) {
      result.skipped += 1;
      return;
    }
    const data = object(row.data);
    const phone = text(data.phone);
    const attempts = Number(data.attempts ?? 0);
    const processingAt = text(data.processingAt);
    const processingIsFresh =
      row.status === "processing" &&
      processingAt &&
      now.getTime() - new Date(processingAt).getTime() < PROCESSING_STALE_MS;
    if (!phone || attempts >= MAX_ATTEMPTS || processingIsFresh) {
      result.skipped += 1;
      return;
    }
    let expectedStatus = row.status;
    if (row.status === "processing") {
      const recoveredData = { ...data, status: "retry", processingAt: null };
      const recovered = await prisma.adminRecord.updateMany({
        where: {
          id: row.id,
          status: "processing",
          updatedAt: { lte: new Date(now.getTime() - PROCESSING_STALE_MS) },
        },
        data: { status: "retry", data: recoveredData as Prisma.InputJsonValue },
      });
      if (!recovered.count) {
        result.skipped += 1;
        return;
      }
      expectedStatus = "retry";
    }
    const claimedData = { ...data, status: "processing", processingAt: now.toISOString() };
    const claimed = await prisma.adminRecord.updateMany({
      where: { id: row.id, status: expectedStatus },
      data: { status: "processing", data: claimedData as Prisma.InputJsonValue },
    });
    if (!claimed.count) {
      result.skipped += 1;
      return;
    }
    try {
      const delivery = await sendSmsMessage(
        phone,
        `«${row.productTitle}» در رواج رونمایی شد.\nhttps://rawag.ir/products/${encodeURIComponent(row.productSlug)}`,
      );
      await prisma.adminRecord.update({
        where: { id: row.id },
        data: {
          status: "delivered",
          data: {
            ...claimedData,
            status: "delivered",
            attempts: attempts + 1,
            deliveredAt: now.toISOString(),
            delivery,
            processingAt: null,
          } as Prisma.InputJsonValue,
        },
      });
      result.sent += 1;
    } catch (error) {
      const nextAttempts = attempts + 1;
      const retryMinutes = Math.min(60, 2 ** nextAttempts * 5);
      await prisma.adminRecord.update({
        where: { id: row.id },
        data: {
          status: nextAttempts >= MAX_ATTEMPTS ? "failed" : "retry",
          data: {
            ...claimedData,
            status: nextAttempts >= MAX_ATTEMPTS ? "failed" : "retry",
            attempts: nextAttempts,
            lastError: error instanceof Error ? error.message.slice(0, 500) : "ارسال ناموفق",
            lastAttemptAt: now.toISOString(),
            nextAttemptAt: new Date(now.getTime() + retryMinutes * 60_000).toISOString(),
            processingAt: null,
          } as Prisma.InputJsonValue,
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
