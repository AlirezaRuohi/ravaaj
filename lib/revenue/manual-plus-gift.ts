import { isPaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";

export const MAX_MANUAL_GIFT_DAYS = 365;

export function validateManualGift(input: {
  planKey: string;
  days: number;
  reason: string;
  startAt?: string | null;
}, now = new Date()) {
  if (!isPaidPlusV2PlanKey(input.planKey)) return { ok: false as const, code: "PLAN_NOT_SUPPORTED" };
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > MAX_MANUAL_GIFT_DAYS) {
    return { ok: false as const, code: "INVALID_DURATION" };
  }
  if (input.reason.trim().length < 10) return { ok: false as const, code: "REASON_REQUIRED" };
  const start = input.startAt ? new Date(input.startAt) : now;
  if (!Number.isFinite(start.getTime()) || start.getTime() < now.getTime() - 300_000 || start.getTime() > now.getTime() + 180 * 86_400_000) {
    return { ok: false as const, code: "INVALID_START" };
  }
  const end = new Date(start.getTime() + input.days * 86_400_000);
  return { ok: true as const, start, end };
}
