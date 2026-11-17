import type { WeeklyDiscoveryItem } from "@/lib/data/weekly";
import type { RankingHistoryWeek } from "@/lib/data/ranking-history";

/**
 * Public projection: raw view totals are internal analytics signals only.
 * Apply after server-side score calculation and ordering, before serialization.
 */
export type PublicWeeklyDiscoveryItem = Omit<WeeklyDiscoveryItem, "views">;
export type PublicRankingHistoryWeek = Omit<RankingHistoryWeek, "items"> & {
  items: PublicWeeklyDiscoveryItem[];
};

export function publicWeeklyItems(items: readonly WeeklyDiscoveryItem[]): PublicWeeklyDiscoveryItem[] {
  return items.map(({ views: _privateViews, ...item }) => item);
}

export function publicRankingWeeks(weeks: readonly RankingHistoryWeek[]): PublicRankingHistoryWeek[] {
  return weeks.map((week) => ({ ...week, items: publicWeeklyItems(week.items) }));
}
