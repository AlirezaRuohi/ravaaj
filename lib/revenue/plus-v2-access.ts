import { getPlusV2Plan, type PlusV2AccountBenefits, type PlusV2WorkspaceBenefits } from "./plus-v2-contract";

export type PlusV2SubscriptionSnapshot = {
  id: string;
  ownerUserId: string;
  workspaceId: string | null;
  planKey: string;
  status: string;
  billingCycle: "monthly" | "yearly";
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
};

export type PlusV2ActivationFailure = "invalid_plan" | "invalid_scope" | "invalid_period" | "account_overlap" | "workspace_overlap";

function activeStatus(status: string) {
  return status === "active" || status === "trialing";
}

function dateRangeValid(sub: PlusV2SubscriptionSnapshot) {
  return Number.isFinite(sub.currentPeriodStart.getTime())
    && Number.isFinite(sub.currentPeriodEnd.getTime())
    && sub.currentPeriodStart < sub.currentPeriodEnd;
}

export function validV2SubscriptionScope(sub: PlusV2SubscriptionSnapshot) {
  if (!getPlusV2Plan(sub.planKey) || sub.planKey === "free") return false;
  return sub.planKey === "discover" ? sub.workspaceId === null : Boolean(sub.workspaceId);
}

export function isEffectiveV2Subscription(sub: PlusV2SubscriptionSnapshot, now = new Date()) {
  return activeStatus(sub.status)
    && dateRangeValid(sub)
    && validV2SubscriptionScope(sub)
    && sub.currentPeriodStart <= now
    && now < sub.currentPeriodEnd;
}

export function checkPlusV2Activation(
  candidate: PlusV2SubscriptionSnapshot,
  existing: readonly PlusV2SubscriptionSnapshot[],
): { ok: true } | { ok: false; reason: PlusV2ActivationFailure } {
  if (!getPlusV2Plan(candidate.planKey) || candidate.planKey === "free" || !activeStatus(candidate.status)) {
    return { ok: false, reason: "invalid_plan" };
  }
  if (!validV2SubscriptionScope(candidate) || !candidate.ownerUserId) {
    return { ok: false, reason: "invalid_scope" };
  }
  if (!dateRangeValid(candidate)) return { ok: false, reason: "invalid_period" };
  for (const row of existing) {
    if (row.id === candidate.id || !activeStatus(row.status) || !validV2SubscriptionScope(row) || !dateRangeValid(row)) continue;
    if (candidate.currentPeriodStart >= row.currentPeriodEnd || row.currentPeriodStart >= candidate.currentPeriodEnd) continue;
    const accountSlot = (key: string) => key === "discover" || key === "peak";
    const workspaceSlot = (key: string) => key === "growth" || key === "peak";
    if (accountSlot(candidate.planKey) && accountSlot(row.planKey) && candidate.ownerUserId === row.ownerUserId) {
      return { ok: false, reason: "account_overlap" };
    }
    if (workspaceSlot(candidate.planKey) && workspaceSlot(row.planKey) && candidate.workspaceId === row.workspaceId) {
      return { ok: false, reason: "workspace_overlap" };
    }
  }
  return { ok: true };
}

export function resolvePlusV2Access(input: {
  userId: string;
  workspaceId: string;
  subscriptions: readonly PlusV2SubscriptionSnapshot[];
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const active = input.subscriptions.filter((sub) => isEffectiveV2Subscription(sub, now));
  const personal = active.filter((sub) => sub.ownerUserId === input.userId && (
    sub.planKey === "discover" || sub.planKey === "peak"
    || (sub.planKey === "growth" && sub.workspaceId === input.workspaceId)
  ));
  const managed = active.filter((sub) => sub.workspaceId === input.workspaceId
    && (sub.planKey === "growth" || sub.planKey === "peak"));
  const base = getPlusV2Plan("free")!;
  const account: PlusV2AccountBenefits = {
    earlyPrivateMessages: personal.some((sub) => getPlusV2Plan(sub.planKey)!.account.earlyPrivateMessages),
    partnerOffers: personal.some((sub) => getPlusV2Plan(sub.planKey)!.account.partnerOffers),
    productSelectionRequestsPerMonth: Math.max(base.account.productSelectionRequestsPerMonth, ...personal.map((sub) => getPlusV2Plan(sub.planKey)!.account.productSelectionRequestsPerMonth)),
    personalNotifications: personal.some((sub) => getPlusV2Plan(sub.planKey)!.account.personalNotifications),
    adFree: personal.some((sub) => getPlusV2Plan(sub.planKey)!.account.adFree),
    prioritySupport: personal.some((sub) => getPlusV2Plan(sub.planKey)!.account.prioritySupport),
  };
  const workspacePlan = managed.some((sub) => sub.planKey === "peak")
    ? getPlusV2Plan("peak")!
    : managed.some((sub) => sub.planKey === "growth")
      ? getPlusV2Plan("growth")!
      : base;
  const workspace: PlusV2WorkspaceBenefits = workspacePlan.workspace;
  return {
    account,
    workspace,
    workspaceLimits: {
      managingMembers: workspacePlan.memberLimit,
      mediaMiBPerContent: workspacePlan.mediaMiBPerContent,
      workspaceStorageMiB: workspacePlan.workspaceStorageMiB,
    },
    personalPlanKeys: [...new Set(personal.map((sub) => sub.planKey))].sort(),
    workspacePlanKey: workspacePlan.key,
    readOnly: true as const,
  };
}

function addUtcMonthsFromAnchor(anchor: Date, months: number) {
  const month = anchor.getUTCMonth() + months;
  const year = anchor.getUTCFullYear() + Math.floor(month / 12);
  const index = ((month % 12) + 12) % 12;
  const day = Math.min(anchor.getUTCDate(), new Date(Date.UTC(year, index + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, index, day,
    anchor.getUTCHours(), anchor.getUTCMinutes(), anchor.getUTCSeconds(), anchor.getUTCMilliseconds()));
}

export function plusV2MonthlyQuotaWindow(subscription: PlusV2SubscriptionSnapshot, now = new Date()) {
  if (!isEffectiveV2Subscription(subscription, now)) return null;
  const anchor = subscription.currentPeriodStart;
  for (let i = 0; i < 12; i += 1) {
    const start = addUtcMonthsFromAnchor(anchor, i);
    const next = addUtcMonthsFromAnchor(anchor, i + 1);
    const end = next < subscription.currentPeriodEnd ? next : subscription.currentPeriodEnd;
    if (start <= now && now < end) return { start, end, subscriptionId: subscription.id };
    if (start >= subscription.currentPeriodEnd) break;
  }
  return null;
}
