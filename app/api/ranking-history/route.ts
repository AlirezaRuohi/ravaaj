import { NextRequest, NextResponse } from "next/server";
import { getRankingHistoryWeeks } from "@/lib/data/ranking-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parsePositiveInteger(value: string | null, fallback: number) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function GET(request: NextRequest) {
  const offset = parsePositiveInteger(request.nextUrl.searchParams.get("offset"), 1);
  const limit = Math.min(5, parsePositiveInteger(request.nextUrl.searchParams.get("limit"), 5));

  try {
    const weeks = await getRankingHistoryWeeks(offset, limit);
    const allEmpty = weeks.every((week) => week.items.length === 0);

    return NextResponse.json(
      {
        weeks,
        nextOffset: offset + weeks.length,
        // In preview environments the database is intentionally unavailable,
        // so empty weeks do not prove the archive has ended. Production can
        // stop once a full batch contains no activity.
        hasMore: process.env.DATABASE_URL ? weeks.length === limit && !allEmpty : weeks.length === limit,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[ranking-history] failed", error);
    return NextResponse.json(
      { weeks: [], nextOffset: offset, hasMore: false, message: "آرشیو رتبه‌بندی فعلاً در دسترس نیست." },
      { status: 500 },
    );
  }
}
