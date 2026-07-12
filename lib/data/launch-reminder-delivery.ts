import { ReviewStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { sendSmsMessage } from "@/lib/communications/sms";

const PUBLIC_STATUSES = [ReviewStatus.approved, ReviewStatus.published];
const MAX_ATTEMPTS = 5;

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function runLaunchReminderDelivery(now = new Date()) {
  const [products, reminderRows] = await Promise.all([
    prisma.product.findMany({
      where: { status: { in: PUBLIC_STATUSES } },
      select: { slug: true, title: true, metadata: true },
    }),
    prisma.adminRecord.findMany({
      where: { entity: "launchReminders", status: { in: ["active", "retry"] } },
      orderBy: { updatedAt: "asc" },
      take: 100,
    }),
  ]);
  const due = new Map(products.flatMap((product) => {
    const launchAt = text(object(product.metadata).launchAt);
    const timestamp = launchAt ? new Date(launchAt).getTime() : NaN;
    return Number.isFinite(timestamp) && timestamp <= now.getTime() ? [[product.slug, product] as const] : [];
  }));
  const result = { checked: reminderRows.length, sent: 0, failed: 0, skipped: 0 };

  for (const row of reminderRows) {
    const data = object(row.data);
    const launchKey = text(data.launchKey);
    const phone = text(data.phone);
    const attempts = Number(data.attempts ?? 0);
    const nextAttemptAt = text(data.nextAttemptAt);
    if (!due.has(launchKey) || !phone || attempts >= MAX_ATTEMPTS || (nextAttemptAt && new Date(nextAttemptAt) > now)) {
      result.skipped += 1;
      continue;
    }
    const product = due.get(launchKey)!;
    try {
      const delivery = await sendSmsMessage(phone, `«${product.title}» در رواج رونمایی شد.\nhttps://rawag.ir/products/${encodeURIComponent(product.slug)}`);
      await prisma.adminRecord.update({
        where: { id: row.id },
        data: {
          status: "delivered",
          data: { ...data, status: "delivered", attempts: attempts + 1, deliveredAt: now.toISOString(), delivery } as Prisma.InputJsonValue,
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
            ...data,
            status: nextAttempts >= MAX_ATTEMPTS ? "failed" : "retry",
            attempts: nextAttempts,
            lastError: error instanceof Error ? error.message.slice(0, 500) : "ارسال ناموفق",
            lastAttemptAt: now.toISOString(),
            nextAttemptAt: new Date(now.getTime() + retryMinutes * 60_000).toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
      result.failed += 1;
    }
  }
  return result;
}
