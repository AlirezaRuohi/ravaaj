import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { buildMediaInventory } from "@/lib/media/inventory";
import { recordCronRun, reportOperationalError } from "@/lib/observability/operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function storedNumber(
  value: unknown,
  key: "publicBlobBytes" | "privateBlobBytes",
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
  const parsed = Number((value as Record<string, unknown>)[key]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const startedAt = new Date();
  try {
    const [previousRun, config] = await Promise.all([
      prisma.cronRun.findFirst({
        where: { job: "media-inventory", ok: true },
        orderBy: { finishedAt: "desc" },
        select: { result: true },
      }),
      prisma.mediaRuntimeConfig.findUnique({
        where: { key: "uploads" },
        select: {
          publicStorageMaxBytes: true,
          privateIncomingMaxBytes: true,
        },
      }),
    ]);
    const inventory = await buildMediaInventory();
    const finishedAt = new Date();
    await recordCronRun({
      job: "media-inventory",
      ok: true,
      startedAt,
      finishedAt,
      result: inventory.summary,
    });
    if (inventory.summary.missingOrMismatchedCount > 0) {
      await reportOperationalError(
        "media:inventory-mismatch",
        new Error(`${inventory.summary.missingOrMismatchedCount} media object(s) are missing or mismatched`),
        inventory.summary,
      );
    }
    const publicLimit = Number(
      config?.publicStorageMaxBytes ??
        BigInt(Number(process.env.MEDIA_PUBLIC_STORAGE_MAX_BYTES) || 100 * 1024 * 1024 * 1024),
    );
    const privateLimit = Number(
      config?.privateIncomingMaxBytes ??
        BigInt(Number(process.env.MEDIA_PRIVATE_INCOMING_MAX_BYTES) || 50 * 1024 * 1024 * 1024),
    );
    const previousPublicBytes = storedNumber(previousRun?.result, "publicBlobBytes");
    const previousPrivateBytes = storedNumber(previousRun?.result, "privateBlobBytes");
    const abnormalPublicGrowth =
      previousPublicBytes >= 100 * 1024 * 1024 &&
      inventory.summary.publicBlobBytes > previousPublicBytes * 2;
    const abnormalPrivateGrowth =
      previousPrivateBytes >= 100 * 1024 * 1024 &&
      inventory.summary.privateBlobBytes > previousPrivateBytes * 2;
    if (
      inventory.summary.publicBlobBytes >= publicLimit * 0.8 ||
      inventory.summary.privateBlobBytes >= privateLimit * 0.8 ||
      abnormalPublicGrowth ||
      abnormalPrivateGrowth
    ) {
      await reportOperationalError(
        "media:storage-capacity",
        new Error("Media storage usage requires attention"),
        {
          ...inventory.summary,
          publicLimit,
          privateLimit,
          previousPublicBytes,
          previousPrivateBytes,
          abnormalPublicGrowth,
          abnormalPrivateGrowth,
        },
      );
    }
    return NextResponse.json(
      { ok: true, inventory },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    await reportOperationalError("media:inventory", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
