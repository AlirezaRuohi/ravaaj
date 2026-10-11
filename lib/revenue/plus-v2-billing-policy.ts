import { isPaidPlusV2PlanKey, type PaidPlusV2PlanKey } from "./plus-v2-contract";
import { checkPlusV2Activation, type PlusV2SubscriptionSnapshot } from "./plus-v2-access";

export type PlusV2TermMonths = 1 | 3 | 6 | 12;

export type PlusV2PriceSnapshot = {
  planKey: PaidPlusV2PlanKey;
  termMonths: PlusV2TermMonths;
  amount: number;
  currency: "IRT";
  priceVersion: number;
  approvedAt: Date;
  active: boolean;
};

export type PlusV2PurchaseQuote = {
  planKey: PaidPlusV2PlanKey;
  termMonths: PlusV2TermMonths;
  ownerUserId: string;
  workspaceId: string | null;
  billingWorkspaceId: string;
  amount: number;
  currency: "IRT";
  priceVersion: number;
};

export type PlusV2PolicyFailure =
  | "invalid_quote"
  | "price_not_approved"
  | "price_mismatch"
  | "invalid_period"
  | "legacy_pro_overlap"
  | "account_overlap"
  | "workspace_overlap";

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

export function isPlusV2TermMonths(value: unknown): value is PlusV2TermMonths {
  return value === 1 || value === 3 || value === 6 || value === 12;
}

export function readPlusV2PurchaseQuote(metadata: unknown): PlusV2PurchaseQuote | null {
  const data = object(object(metadata)?.plusV2Quote);
  if (!data) return null;
  const planKey = data.planKey;
  const termMonths = data.termMonths;
  if (typeof planKey !== "string" || !isPaidPlusV2PlanKey(planKey) || !isPlusV2TermMonths(termMonths)) return null;
  if (typeof data.ownerUserId !== "string" || !data.ownerUserId.trim()
    || typeof data.billingWorkspaceId !== "string" || !data.billingWorkspaceId.trim()) return null;
  const workspaceId = data.workspaceId;
  if (planKey === "discover" ? workspaceId !== null : typeof workspaceId !== "string" || !workspaceId.trim()
    || workspaceId !== data.billingWorkspaceId) return null;
  if (!Number.isSafeInteger(data.amount) || (data.amount as number) <= 0
    || data.currency !== "IRT" || !Number.isSafeInteger(data.priceVersion)
    || (data.priceVersion as number) <= 0) return null;
  return {
    planKey, termMonths, ownerUserId: data.ownerUserId.trim(),
    workspaceId: workspaceId as string | null,
    billingWorkspaceId: data.billingWorkspaceId.trim(),
    amount: data.amount as number, currency: "IRT",
    priceVersion: data.priceVersion as number,
  };
}

export function plusV2AddUtcMonths(anchor: Date, months: number) {
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth() + months;
  const day = Math.min(anchor.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day, anchor.getUTCHours(), anchor.getUTCMinutes(),
    anchor.getUTCSeconds(), anchor.getUTCMilliseconds()));
}

export function verifyPlusV2Purchase(input: {
  quote: PlusV2PurchaseQuote;
  price: PlusV2PriceSnapshot | null;
  periodStart: Date;
  legacyPro: readonly { workspaceId: string; status: string; currentPeriodStart: Date; currentPeriodEnd: Date }[];
  existingV2: readonly PlusV2SubscriptionSnapshot[];
}): { ok: true; periodEnd: Date } | { ok: false; reason: PlusV2PolicyFailure } {
  const { quote, price } = input;
  if (!quote.ownerUserId || !quote.billingWorkspaceId || (quote.planKey === "discover" ? quote.workspaceId !== null
    : quote.workspaceId !== quote.billingWorkspaceId)) return { ok: false, reason: "invalid_quote" };
  if (!price || !price.active || !Number.isFinite(price.approvedAt.getTime())) {
    return { ok: false, reason: "price_not_approved" };
  }
  if (quote.planKey !== price.planKey || quote.termMonths !== price.termMonths
    || quote.amount !== price.amount || quote.currency !== price.currency || quote.priceVersion !== price.priceVersion) {
    return { ok: false, reason: "price_mismatch" };
  }
  if (!Number.isFinite(input.periodStart.getTime()) || quote.termMonths <= 0) {
    return { ok: false, reason: "invalid_period" };
  }
  const periodEnd = plusV2AddUtcMonths(input.periodStart, quote.termMonths);
  if (!(periodEnd > input.periodStart)) return { ok: false, reason: "invalid_period" };

  if (input.legacyPro.some((sub) => sub.workspaceId === quote.billingWorkspaceId
    && (sub.status === "active" || sub.status === "trialing")
    && sub.currentPeriodStart < periodEnd && sub.currentPeriodEnd > input.periodStart)) {
    return { ok: false, reason: "legacy_pro_overlap" };
  }

  const candidate: PlusV2SubscriptionSnapshot = {
    id: "new-plus-v2-quote", ownerUserId: quote.ownerUserId, workspaceId: quote.workspaceId,
    planKey: quote.planKey, status: "active", billingCycle: quote.termMonths === 12 ? "yearly" : "monthly",
    currentPeriodStart: input.periodStart, currentPeriodEnd: periodEnd,
  };
  const overlap = checkPlusV2Activation(candidate, input.existingV2);
  if (!overlap.ok) return { ok: false, reason: overlap.reason === "account_overlap" ? "account_overlap"
    : overlap.reason === "workspace_overlap" ? "workspace_overlap" : "invalid_quote" };
  return { ok: true, periodEnd };
}

/**
 * V2 has no silent immediate plan switching or proration.
 * The next paid term can start only after an existing term ends.
 * Users keep all already-created data after downgrade.
 */
export function plusV2ChangePolicy(end: Date) {
  return {
    proration: "unsupported" as const,
    schedule: "after_current_period" as const,
    effectiveNotBefore: end,
    deleteExistingContent: false as const,
    requireNewVerifiedPurchase: true as const,
  };
}

/**
 * Counts complete calendar months from the earliest uninterrupted, paid,
 * same-scope membership. A lapse, trial, or early cancellation resets tenure.
 * Does not guess a payment from status alone: callers must supply verified paid rows.
 */
export function plusV2CompletedConsecutiveMonths(
  rows: readonly (Pick<PlusV2SubscriptionSnapshot, "planKey" | "workspaceId" | "status" | "currentPeriodStart" | "currentPeriodEnd"> & {
    accessSource: string;
  })[],
  planScope: { planKey: "growth" | "peak"; workspaceId: string },
  now: Date,
) {
  const sorted = rows.filter((row) => row.planKey === planScope.planKey && row.workspaceId === planScope.workspaceId
    && row.accessSource === "paid" && (row.status === "active" || row.status === "expired")
    && row.currentPeriodEnd > row.currentPeriodStart)
    .sort((a, b) => a.currentPeriodStart.getTime() - b.currentPeriodStart.getTime());
  const current = sorted.findLast((sub) => sub.status === "active"
    && sub.currentPeriodStart <= now && now < sub.currentPeriodEnd);
  if (!current) return 0;
  let earliest = current.currentPeriodStart;
  for (let i = sorted.indexOf(current) - 1; i >= 0; i--) {
    const prior = sorted[i];
    if (prior.currentPeriodEnd.getTime() !== earliest.getTime()) break;
    earliest = prior.currentPeriodStart;
  }
  let completed = 0;
  while (completed < 120 && plusV2AddUtcMonths(earliest, completed + 1) <= now) completed++;
  return completed;
}
