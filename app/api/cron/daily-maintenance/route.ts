import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { runRecordedDailyMaintenance } from "@/lib/maintenance/run-recorded";
import { readDailyMaintenanceSchedule } from "@/lib/maintenance/schedule";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const runnerToken = process.env.RAVAAJ_RAILWAY_MAINTENANCE_TOKEN;
  const scheduled = Boolean(runnerToken && authorization === `Bearer ${runnerToken}`);
  const secret = process.env.CRON_SECRET?.trim();
  if (!scheduled && (!secret || authorization !== `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const schedule = scheduled ? await readDailyMaintenanceSchedule() : null;
    if (schedule?.current) {
      return NextResponse.json({ ok: true, skipped: true, status: "healthy", nextRunAt: schedule.nextRunAt });
    }
    const lastAttempt = schedule?.lastAttemptAt?.getTime();
    if (lastAttempt && Date.now() - lastAttempt < 4 * 60_000) {
      return NextResponse.json({ ok: true, skipped: true, status: "retry-pending" }, { status: 202 });
    }

    return await withPublicDiscoveryMutation(async () => {
      const result = await runRecordedDailyMaintenance(schedule?.dueAt);
      return NextResponse.json(
        schedule ? { ...result, nextRunAt: schedule.nextRunAt } : result,
        { status: result.status === "already-running" ? 202 : 200 },
      );
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Daily maintenance failed" }, { status: 500 });
  }
}
