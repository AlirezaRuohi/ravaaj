import { getCurrentWeeklyWindow } from "./weekly-period";

export type RankingArchiveRange = "1m" | "3m" | "6m" | "all";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const RANGE_MONTHS: Record<Exclude<RankingArchiveRange, "all">, number> = {
  "1m": 1,
  "3m": 3,
  "6m": 6,
};

export function isRankingArchiveRange(value: string | null): value is RankingArchiveRange {
  return value === "1m" || value === "3m" || value === "6m" || value === "all";
}

function monthsEarlier(now: Date, months: number) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() - months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(
    year,
    month,
    Math.min(now.getUTCDate(), lastDay),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
    now.getUTCMilliseconds(),
  ));
}

export function getRankingArchiveRangeMaxOffset(
  range: RankingArchiveRange,
  now = new Date(),
): number | null {
  if (range === "all") return null;

  const cutoff = monthsEarlier(now, RANGE_MONTHS[range]).getTime();
  let oldestOffset = 0;

  for (let offset = 1; offset <= 32; offset += 1) {
    const lastWeekEnd = getCurrentWeeklyWindow(
      new Date(now.getTime() - offset * WEEK_MS),
    ).endAtExclusive.getTime();

    if (lastWeekEnd <= cutoff) break;
    oldestOffset = offset;
  }

  return oldestOffset;
}

export function getRankingArchiveOldestActivityOffset(
  firstActivity: Date | null,
  now = new Date(),
): number {
  if (!firstActivity || !Number.isFinite(firstActivity.getTime())) return 0;
  const currentStart = getCurrentWeeklyWindow(now).startAt.getTime();
  const firstStart = getCurrentWeeklyWindow(firstActivity).startAt.getTime();
  return Math.max(0, Math.round((currentStart - firstStart) / WEEK_MS));
}
