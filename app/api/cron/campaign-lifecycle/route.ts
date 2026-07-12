import { NextResponse } from "next/server";
import { runCampaignLifecycle } from "@/lib/data/campaign-lifecycle";
import { runLaunchReminderDelivery } from "@/lib/data/launch-reminder-delivery";
import { recordCronRun, reportOperationalError } from "@/lib/observability/operations";
import { reconcileBrokenMediaReferences } from "@/lib/media/reconcile";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const startedAt = new Date();
  try {
    const [campaigns, launchReminders, media] = await Promise.all([
      runCampaignLifecycle(),
      runLaunchReminderDelivery(),
      reconcileBrokenMediaReferences(),
    ]);
    const result = { campaigns, launchReminders, media };
    await recordCronRun({ job: "campaign-lifecycle", ok: true, startedAt, finishedAt: new Date(), result });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const finishedAt = new Date();
    await recordCronRun({ job: "campaign-lifecycle", ok: false, startedAt, finishedAt, error: error instanceof Error ? error.message : "unknown" }).catch(() => undefined);
    await reportOperationalError("cron:campaign-lifecycle", error);
    return NextResponse.json({ ok: false, error: "Cron failed" }, { status: 500 });
  }
}
