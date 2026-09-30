export const MAX_PLUS_MONTHLY_PRICE = 2_000_000_000;

export function normalizePlusMonthlyPrice(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_PLUS_MONTHLY_PRICE) {
    return null;
  }
  return parsed;
}

export function usagePercent(used: number, limit: number) {
  if (limit <= 0) return used > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

export function isGiftReviewStatus(status: string) {
  return status === "needs_review" || status === "merged_duplicate";
}
