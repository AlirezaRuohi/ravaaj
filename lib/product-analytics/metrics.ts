import type { ProductAnalyticsRange } from "./time";

export type GrowthResult =
  | { state: "new"; delta: number; percent: null }
  | { state: "unchanged"; delta: 0; percent: 0 }
  | { state: "comparable"; delta: number; percent: number }
  | { state: "insufficient"; delta: number; percent: null };

export function calculateGrowth(input: {
  current: number;
  previous: number;
  coverageStartAt: Date | null;
  publishedAt?: Date | null;
  range: ProductAnalyticsRange;
}): GrowthResult {
  const { current, previous, coverageStartAt, publishedAt, range } = input;
  const delta = current - previous;

  if (publishedAt && publishedAt >= range.from && publishedAt < range.to) {
    return { state: "new", delta: current, percent: null };
  }

  if (!coverageStartAt || coverageStartAt > range.previousFrom) {
    return { state: "insufficient", delta, percent: null };
  }

  if (
    publishedAt &&
    publishedAt > range.previousFrom &&
    publishedAt < range.from
  ) {
    return { state: "insufficient", delta, percent: null };
  }

  if (previous === 0) {
    return current > 0
      ? { state: "new", delta: current, percent: null }
      : { state: "unchanged", delta: 0, percent: 0 };
  }

  return {
    state: "comparable",
    delta,
    percent: (delta / previous) * 100,
  };
}
