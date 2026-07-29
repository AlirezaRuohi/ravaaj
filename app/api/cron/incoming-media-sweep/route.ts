import { NextResponse } from "next/server";
import { sweepIncomingMedia } from "@/lib/media/incoming-sweep";
import { recordCronRun, reportOperationalError } from "@/lib/observability/operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = new Date();
  try {
    const result = await sweepIncomingMedia({
      limit: 1_000,
      deadlineAt: Date.now() + 50_000,
    });
    const finishedAt = new Date();
    await recordCronRun({
      job: "media-incoming-sweep",
      ok: true,
      startedAt,
      finishedAt,
      result,
    }).catch((error) =>
      reportOperationalError("cron:media-incoming-sweep:record", error),
    );
    return NextResponse.json(
      { ok: true, result },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    await reportOperationalError("cron:media-incoming-sweep", error);
    return NextResponse.json(
      { ok: false, error: "Incoming media sweep failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
