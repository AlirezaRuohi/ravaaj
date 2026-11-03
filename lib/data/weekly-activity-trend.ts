export type WeeklyActivityDirection = "up" | "down" | "steady" | "new" | "unknown";

export type WeeklyActivityTrend = {
  growth: number;
  growthTrend: WeeklyActivityDirection;
};

export function computeWeeklyActivityTrend(current: number, previous: number): WeeklyActivityTrend {
  const currentScore = Number.isFinite(current) ? Math.max(0, current) : 0;
  const previousScore = Number.isFinite(previous) ? Math.max(0, previous) : 0;

  if (previousScore === 0 && currentScore > 0) {
    return { growth: 0, growthTrend: "new" };
  }
  if (currentScore === previousScore) {
    return { growth: 0, growthTrend: "steady" };
  }
  const largerScore = Math.max(currentScore, previousScore);
  const growth = largerScore > 0
    ? Math.min(100, Math.max(0, Math.round((Math.abs(currentScore - previousScore) / largerScore) * 100)))
    : 0;
  return { growth, growthTrend: currentScore > previousScore ? "up" : "down" };
}
