import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { isSiteNoticeVisible, readStoredSiteNotice } from "@/lib/notifications/site-notice";

export const dynamic = "force-dynamic";

// One lightweight database read per instance per 30 seconds, not per visitor.
async function readNoticeRow() {
  return prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "site-notice", recordId: "current" } },
    select: { data: true, updatedAt: true },
  });
}
let cached: { row: Awaited<ReturnType<typeof readNoticeRow>>; expiresAt: number } | null = null;

export async function GET() {
  try {
    if (!cached || cached.expiresAt <= Date.now()) {
      const row = await readNoticeRow();
      cached = { row, expiresAt: Date.now() + 30_000 };
    }
    const row = cached.row;
    const notice = row ? readStoredSiteNotice(row.data, row.updatedAt) : null;
    if (!notice || !notice.enabled) {
      return NextResponse.json({ notice: null }, { headers: { "Cache-Control": "no-store" } });
    }
    // Do not contact Redis for a banner targeting everyone.
    let signedIn = false;
    if (notice.audience !== "all") {
      try {
        signedIn = Boolean(await getSessionUserId());
      } catch (error) {
        console.error("[site-notice] session status unavailable", error instanceof Error ? error.message : "unknown");
        return NextResponse.json({ notice: null }, { headers: { "Cache-Control": "no-store" } });
      }
    }
    return NextResponse.json(
      { notice: isSiteNoticeVisible(notice, signedIn) ? notice : null },
      { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    );
  } catch (error) {
    // An announcement must never take down the main site if its store is degraded.
    console.error("[site-notice] read failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ notice: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
