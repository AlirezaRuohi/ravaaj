import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { reportOperationalError } from "@/lib/observability/operations";
import {
  capturePublicSystemStatus,
  prunePublicStatusSnapshots,
} from "@/lib/observability/public-system-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = new Date();
  try {
    const status = await capturePublicSystemStatus();
    const latest = await prisma.serviceStatusSnapshot.findFirst({
      orderBy: { checkedAt: "desc" },
      select: { checkedAt: true, bucketStart: true },
    });

    if (!latest || latest.checkedAt.getTime() < startedAt.getTime() - 5_000) {
      throw new Error("Public status snapshot was not persisted");
    }

    const prunedSnapshots = await prunePublicStatusSnapshots(new Date());
    return NextResponse.json(
      {
        ok: true,
        status: status.status,
        checkedAt: status.checkedAt,
        recordedAt: latest.checkedAt.toISOString(),
        bucketStart: latest.bucketStart.toISOString(),
        prunedSnapshots,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  } catch (error) {
    await reportOperationalError("cron:status-snapshot", error).catch(() => undefined);
    console.error("[cron:status-snapshot] failed", error);
    return NextResponse.json(
      { ok: false, error: "Status snapshot failed" },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }
}
