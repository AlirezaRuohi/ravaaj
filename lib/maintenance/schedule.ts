import { prisma } from "@/lib/db/prisma";
import { DAILY_MAINTENANCE_JOB } from "@/lib/maintenance/checkpoint";

const DAY_MS = 86_400_000;
const GRACE_MS = 90 * 60_000;

export function dailyMaintenanceWindow(now: Date) {
  const utc = new Date(now);
  utc.setUTCHours(2, 23, 0, 0);
  const dueAt = utc.getTime() <= now.getTime() ? utc : new Date(utc.getTime() - DAY_MS);
  return { dueAt, nextRunAt: new Date(dueAt.getTime() + DAY_MS) };
}

export async function readDailyMaintenanceSchedule(now = new Date()) {
  const [record] = await prisma.$queryRaw<Array<{ lastSuccessAt: Date | null; lastAttemptAt: Date | null }>>`
    SELECT max("finishedAt") AS "lastAttemptAt",
           greatest(
             max("finishedAt") FILTER (WHERE ok AND coalesce(result->>'status', 'healthy') = 'healthy'),
             (SELECT "completedAt" FROM maintenance_checkpoints WHERE job = ${DAILY_MAINTENANCE_JOB} AND status = 'healthy')
           ) AS "lastSuccessAt"
    FROM cron_runs
    WHERE job = ${DAILY_MAINTENANCE_JOB}
  `;
  const { dueAt, nextRunAt } = dailyMaintenanceWindow(now);
  const lastSuccessAt = record?.lastSuccessAt ?? null;
  const lastAttemptAt = record?.lastAttemptAt ?? null;
  const current = Boolean(lastSuccessAt && lastSuccessAt >= dueAt);
  return {
    dueAt,
    nextRunAt,
    lastSuccessAt,
    lastAttemptAt,
    current,
    missed: !current && now.getTime() - dueAt.getTime() >= GRACE_MS,
  };
}
