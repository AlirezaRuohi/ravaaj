export const CAMPAIGN_LIFECYCLE = [
  "draft",
  "pending_review",
  "scheduled",
  "active",
  "stop_requested",
  "paused",
  "successful",
  "failed",
  "ended",
  "archived",
] as const;

export type CampaignLifecycle = (typeof CAMPAIGN_LIFECYCLE)[number];
export type CampaignFundingModel = "all-or-nothing" | "keep-what-you-raise";
export type SupporterPrivacyMode = "public" | "display_name" | "anonymous";
export type RewardKind = "physical" | "digital" | "service" | "access" | "donation";

export const CAMPAIGN_CURRENCY = "IRT" as const;
export const CAMPAIGN_CURRENCY_LABEL = "تومان" as const;

export const PUBLIC_CAMPAIGN_LIFECYCLES: readonly CampaignLifecycle[] = [
  "active",
  "stop_requested",
  "paused",
  "successful",
  "failed",
  "ended",
] as const;

const CAMPAIGN_LIFECYCLE_LABELS: Record<CampaignLifecycle, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بررسی",
  scheduled: "زمان‌بندی‌شده",
  active: "فعال",
  stop_requested: "درخواست توقف",
  paused: "متوقف‌شده",
  successful: "هدف محقق شد",
  failed: "ناموفق",
  ended: "پایان‌یافته",
  archived: "آرشیوشده",
};

export function isPublicCampaignLifecycle(value: unknown): value is CampaignLifecycle {
  return PUBLIC_CAMPAIGN_LIFECYCLES.includes(normalizeLifecycle(value));
}

export function campaignLifecycleLabel(value: unknown): string {
  return CAMPAIGN_LIFECYCLE_LABELS[normalizeLifecycle(value)];
}

export function formatCampaignMoney(value: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(Math.max(0, Math.trunc(value || 0)))} ${CAMPAIGN_CURRENCY_LABEL}`;
}

export const FULFILLMENT_STATUSES = [
  "pending_preparation",
  "ready_to_ship",
  "shipped",
  "delivered",
  "returned",
  "canceled",
  "digital_ready",
  "digital_delivered",
  "service_scheduled",
  "service_completed",
] as const;

export function normalizeLifecycle(value: unknown): CampaignLifecycle {
  const normalized = String(value ?? "").trim();
  return (CAMPAIGN_LIFECYCLE as readonly string[]).includes(normalized)
    ? (normalized as CampaignLifecycle)
    : "draft";
}

export function normalizePrivacyMode(value: unknown): SupporterPrivacyMode {
  const normalized = String(value ?? "").trim();
  if (normalized === "public" || normalized === "display_name") return normalized;
  return "anonymous";
}

export function normalizeRewardKind(value: unknown): RewardKind {
  const normalized = String(value ?? "").trim();
  if (["digital", "service", "access", "donation"].includes(normalized)) return normalized as RewardKind;
  return "physical";
}

export function rewardNeedsShipping(kind: RewardKind) {
  return kind === "physical";
}

export function calculateEndAt(start: Date, durationDays: number): Date {
  const days = Math.min(365, Math.max(1, Math.trunc(durationDays || 30)));
  return new Date(start.getTime() + days * 86_400_000);
}

export function calculateSettlement(grossAmount: number, feePercent: number) {
  const gross = Math.max(0, Math.trunc(grossAmount));
  const percent = Math.min(100, Math.max(0, Number(feePercent) || 0));
  const fee = Math.round((gross * percent) / 100);
  return { gross, fee, net: Math.max(0, gross - fee) };
}

export function closeCampaign(input: {
  fundingModel: CampaignFundingModel;
  collected: number;
  target: number;
}) {
  const collected = Math.max(0, input.collected);
  const target = Math.max(0, input.target);
  if (input.fundingModel === "all-or-nothing") {
    const reachedGoal = target > 0 && collected >= target;
    return reachedGoal
      ? { lifecycle: "successful" as const, fundStatus: "settlement_pending" as const, refund: false }
      : { lifecycle: "failed" as const, fundStatus: "refunding" as const, refund: true };
  }
  return {
    lifecycle: collected > 0 ? ("successful" as const) : ("ended" as const),
    fundStatus: collected > 0 ? ("settlement_pending" as const) : ("closed" as const),
    refund: false,
  };
}

export function canAcceptCampaignPayment(input: {
  lifecycleStatus: string;
  paymentEnabled: boolean;
  endAt: Date | null;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  if (input.lifecycleStatus !== "active") return { ok: false as const, reason: "این همراهی فعال نیست." };
  if (!input.paymentEnabled) return { ok: false as const, reason: "پرداخت این همراهی غیرفعال است." };
  if (!input.endAt || input.endAt.getTime() <= now.getTime()) return { ok: false as const, reason: "زمان این همراهی به پایان رسیده است." };
  return { ok: true as const };
}

