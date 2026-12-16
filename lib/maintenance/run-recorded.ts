import { runDailyMaintenance } from "@/lib/maintenance/daily-maintenance";
import { DAILY_MAINTENANCE_JOB } from "@/lib/maintenance/checkpoint";
import { recordCronRun, reportOperationalError } from "@/lib/observability/operations";

export async function runRecordedDailyMaintenance(scheduledFor?: Date) {
  const startedAt = new Date();
  try {
    const result = await runDailyMaintenance(scheduledFor);
    if (!result.skipped) {
      await recordCronRun({
        job: DAILY_MAINTENANCE_JOB,
        ok: result.status === "healthy",
        startedAt,
        finishedAt: new Date(),
        result,
      }).catch((error) => reportOperationalError("cron:daily-maintenance:record", error));
    }
    return result;
  } catch (error) {
    await recordCronRun({
      job: DAILY_MAINTENANCE_JOB,
      ok: false,
      startedAt,
      finishedAt: new Date(),
      error: error instanceof Error ? error.message : "unknown",
    }).catch(() => undefined);
    await reportOperationalError("cron:daily-maintenance", error);
    throw error;
  }
}
