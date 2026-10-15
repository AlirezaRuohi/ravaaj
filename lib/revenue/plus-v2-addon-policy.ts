import { PLUS_ADDONS } from "./plus-v2-addons";
import { PLUS_V2_PLANS, type PlusV2PlanKey } from "./plus-v2-contract";

export type AddonScope = "account" | "workspace";
export type AddonMode = "time" | "unit" | "capacity";
export type AddonCode = (typeof ADDON_RULES)[number]["code"];
export const ADDON_RULES = [
  { code: "ad-free", scope: "account", mode: "time", entitlement: "adFree" },
  { code: "prelaunch-chat", scope: "account", mode: "time", entitlement: "earlyPrivateMessages" },
  { code: "partner-offers", scope: "account", mode: "time", entitlement: "partnerOffers" },
  { code: "product-selection-guide", scope: "account", mode: "unit", entitlement: "productSelectionRequestsPerMonth" },
  { code: "personal-alerts", scope: "account", mode: "time", entitlement: "personalNotifications" },
  { code: "priority-support", scope: "account", mode: "time", entitlement: "prioritySupport" },
  { code: "content-boost", scope: "workspace", mode: "unit", entitlement: "sevenDayBoostsPerMonth" },
  { code: "feedback-forms-reactions", scope: "workspace", mode: "time", entitlement: "customReactionsPerContent" },
  { code: "advanced-conversation-management", scope: "workspace", mode: "time", entitlement: "advancedConversationManagement" },
  { code: "advanced-analytics-report", scope: "workspace", mode: "time", entitlement: "advancedAnalyticsAndExport" },
  { code: "special-badges-themes", scope: "workspace", mode: "time", entitlement: "premiumProfileDesigns" },
  { code: "linkedin-introduction", scope: "workspace", mode: "unit", entitlement: "linkedinPostsPerMonth" },
  { code: "article-with-link", scope: "workspace", mode: "unit", entitlement: "articlesPerPeriod" },
  { code: "followers-campaign", scope: "workspace", mode: "unit", entitlement: "followerCampaignsPerMonth" },
  { code: "message-credit", scope: "workspace", mode: "unit", entitlement: "smsCredits" },
  { code: "extra-member", scope: "workspace", mode: "capacity", entitlement: "memberLimit" },
  { code: "extra-media-space", scope: "workspace", mode: "capacity", entitlement: "storageMiB" },
  { code: "launch-growth-review-session", scope: "workspace", mode: "unit", entitlement: "consultationMinutesPerMonth" },
] as const satisfies ReadonlyArray<{ code: string; scope: AddonScope; mode: AddonMode; entitlement: string }>;

export const isAddonCode = (v: unknown): v is AddonCode =>
  typeof v === "string" && ADDON_RULES.some(rule => rule.code === v);
export const addonRule = (code: AddonCode) => ADDON_RULES.find(r => r.code === code)!;
export const addonSalesEnabled = () => process.env.RAWAG_PLUS_V2_ADDONS_ENABLED === "true";
export const addonFulfillmentEnabled = () => process.env.RAWAG_PLUS_V2_ADDON_FULFILLMENT_ENABLED === "true";

export function includedAddonAllowance(code: AddonCode, accountPlan: PlusV2PlanKey, workspacePlan: PlusV2PlanKey) {
  const account = PLUS_V2_PLANS[accountPlan].account;
  const plan = PLUS_V2_PLANS[workspacePlan];
  switch (code) {
    case "ad-free": return account.adFree ? 1 : 0;
    case "prelaunch-chat": return account.earlyPrivateMessages ? 1 : 0;
    case "partner-offers": return account.partnerOffers ? 1 : 0;
    case "product-selection-guide": return account.productSelectionRequestsPerMonth;
    case "personal-alerts": return account.personalNotifications ? 1 : 0;
    case "priority-support": return account.prioritySupport ? 1 : 0;
    case "content-boost": return plan.workspace.sevenDayBoostsPerMonth;
    case "feedback-forms-reactions": return plan.workspace.customReactionsPerContent ? 1 : 0;
    case "advanced-conversation-management": return plan.workspace.advancedConversationManagement ? 1 : 0;
    case "advanced-analytics-report": return plan.workspace.advancedAnalyticsAndExport ? 1 : 0;
    case "special-badges-themes": return plan.workspace.premiumProfileDesigns ? 1 : 0;
    case "linkedin-introduction": return plan.workspace.linkedinPostsPerMonth;
    case "article-with-link": return plan.workspace.articlesPerPeriod;
    case "followers-campaign": return plan.workspace.followerCampaignsPerMonth;
    case "message-credit": return 0;
    case "extra-member": return plan.memberLimit;
    case "extra-media-space": return plan.workspaceStorageMiB;
    case "launch-growth-review-session": return plan.workspace.consultationMinutesPerMonth > 0 ? 1 : 0;
  }
}
export type AddonAllowanceDecision =
  | { needed: false; reason: "invalid_units" | "already_included" | "included_remaining" }
  | { needed: true; unitsToBuy: number; includedRemaining: number };

export function additionalAddonNeeded(input: {
  code: AddonCode; accountPlan: PlusV2PlanKey; workspacePlan: PlusV2PlanKey;
  includedUsed: number; requestedUnits: number; externalCapacityUsed?: number;
}): AddonAllowanceDecision {
  const included = includedAddonAllowance(input.code, input.accountPlan, input.workspacePlan);
  if (!Number.isSafeInteger(input.requestedUnits) || input.requestedUnits < 1 || input.requestedUnits > 2_048)
    return { needed: false, reason: "invalid_units" as const };
  const rule = addonRule(input.code);
  if (rule.mode === "time" && included) return { needed: false, reason: "already_included" as const };
  const used = Math.max(0, input.externalCapacityUsed ?? input.includedUsed);
  const left = Math.max(0, included - used);
  if (input.requestedUnits <= left) return { needed: false, reason: "included_remaining" as const };
  return { needed: true, unitsToBuy: input.requestedUnits - left, includedRemaining: left };
}
export function addonCatalogIntegrity() {
  return PLUS_ADDONS.length === ADDON_RULES.length
    && new Set(PLUS_ADDONS.map(x => x.id)).size === ADDON_RULES.length
    && ADDON_RULES.every(rule => PLUS_ADDONS.some(item => item.id === rule.code));
}
