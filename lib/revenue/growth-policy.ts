export const PERFORMANCE_ALERT_METRICS = ["valid_views", "outbound_clicks", "sessions"] as const;
export const PERFORMANCE_ALERT_OPERATORS = ["gte", "lte"] as const;
export const PERFORMANCE_ALERT_WINDOWS = [1, 7, 30] as const;

export type PerformanceAlertMetric = (typeof PERFORMANCE_ALERT_METRICS)[number];
export type PerformanceAlertOperator = (typeof PERFORMANCE_ALERT_OPERATORS)[number];

export function isGrowthActivationBlocked(input: { activeCount: number; limit: number; targetAlreadyActive?: boolean }) {
  if (input.targetAlreadyActive) return false;
  return input.activeCount >= Math.max(0, input.limit);
}

export function performanceAlertMatches(operator: PerformanceAlertOperator, value: number, threshold: number) {
  return operator === "gte" ? value >= threshold : value <= threshold;
}

export function normalizePerformanceAlertWindow(value: unknown) {
  const parsed = Number(value);
  return (PERFORMANCE_ALERT_WINDOWS as readonly number[]).includes(parsed) ? parsed : 7;
}

export function isSpecialOfferVisible(offer: { status: string; startsAt: Date; endsAt: Date }, now = new Date()) {
  return offer.status === "active"
    && offer.startsAt.getTime() <= now.getTime()
    && now.getTime() < offer.endsAt.getTime();
}
