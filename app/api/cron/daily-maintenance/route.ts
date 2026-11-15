import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { runDailyMaintenance } from "@/lib/maintenance/daily-maintenance";
import { recordCronRun, reportOperationalError } from "@/lib/observability/operations";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = new Date();
  try {
    const result = await runDailyMaintenance();
    const finishedAt = new Date();
    await recordCronRun({
      job: "daily-maintenance",
      ok: result.ok,
      startedAt,
      finishedAt,
      result: result as unknown as Record<string, unknown>,
    }).catch((error) =>
      reportOperationalError("cron:daily-maintenance:record", error),
    );
    return NextResponse.json(result, {
      status: result.status === "already-running" ? 202 : 200,
    });
  } catch (error) {
    const finishedAt = new Date();
    await recordCronRun({
      job: "daily-maintenance",
      ok: false,
      startedAt,
      finishedAt,
      error: error instanceof Error ? error.message : "unknown",
    }).catch(() => undefined);
    await reportOperationalError("cron:daily-maintenance", error);
    return NextResponse.json(
      { ok: false, error: "Daily maintenance failed" },
      { status: 500 },
    );
  }

  });
}
