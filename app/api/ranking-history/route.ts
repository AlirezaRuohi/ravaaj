import { NextRequest, NextResponse } from "next/server";
import { getRankingHistoryWeeks } from "@/lib/data/ranking-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREVIEW_TEMPLATE_WEEK_LIMIT = 20;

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
    const nextOffset = offset + weeks.length;

    return NextResponse.json(
      {
        weeks,
        nextOffset,
        // Production stops after a full batch with no historical activity.
        // Preview has no DB, so keep a finite 20-week template archive for UI review.
        hasMore: process.env.DATABASE_URL
          ? weeks.length === limit && !allEmpty
          : weeks.length === limit && nextOffset <= PREVIEW_TEMPLATE_WEEK_LIMIT,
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
