import { NextRequest, NextResponse } from "next/server";
import { getRankingHistoryWeeks, getRankingHistoryFirstActivity } from "@/lib/data/ranking-history";
import { publicRankingWeeks } from "@/lib/data/public-discovery-metrics";
import {
  getRankingArchiveOldestActivityOffset,
  getRankingArchiveRangeMaxOffset,
  isRankingArchiveRange,
} from "@/lib/data/ranking-archive-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 4;
const PREVIEW_TEMPLATE_WEEK_LIMIT = 20;

function parsePositiveInteger(value: string | null, fallback: number) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function GET(request: NextRequest) {
  const range = request.nextUrl.searchParams.get("range") ?? "1m";
  if (!isRankingArchiveRange(range)) {
    return NextResponse.json({ message: "بازه زمانی آرشیو معتبر نیست." }, { status: 400 });
  }

  const offset = parsePositiveInteger(request.nextUrl.searchParams.get("offset"), 1);
  const limit = Math.min(PAGE_SIZE, parsePositiveInteger(request.nextUrl.searchParams.get("limit"), PAGE_SIZE));

  try {
    const maxOffset = range === "all"
      ? process.env.DATABASE_URL
        ? getRankingArchiveOldestActivityOffset(await getRankingHistoryFirstActivity())
        : PREVIEW_TEMPLATE_WEEK_LIMIT
      : (getRankingArchiveRangeMaxOffset(range) ?? 0);

    const count = Math.min(limit, Math.max(0, maxOffset - offset + 1));
    const weeks = count > 0 ? await getRankingHistoryWeeks(offset, count) : [];
    const nextOffset = offset + weeks.length;

    return NextResponse.json(
      { weeks: publicRankingWeeks(weeks), nextOffset, hasMore: nextOffset <= maxOffset },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[ranking-history] failed", error);
    return NextResponse.json(
      { weeks: [], nextOffset: offset, hasMore: false, message: "آرشیو رتبه‌بندی فعلاً در دسترس نیست." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
