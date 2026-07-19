import { DEFAULT_CAMPAIGN_FEE_PERCENT } from "@/lib/campaign-platform-constants";

export { DEFAULT_CAMPAIGN_FEE_PERCENT };

function clampPercent(value: unknown, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(30, Math.max(0, parsed));
}

/**
 * Server-side source of truth for the platform success fee applied to new
 * campaigns. Admins may still override an individual campaign before the
 * first successful payment.
 */
export function campaignPlatformFeePercent() {
  return clampPercent(process.env.CAMPAIGN_PLATFORM_FEE_PERCENT, DEFAULT_CAMPAIGN_FEE_PERCENT);
}

export function normalizeCampaignFeePercent(value: unknown, fallback = campaignPlatformFeePercent()) {
  return clampPercent(value, fallback);
}
