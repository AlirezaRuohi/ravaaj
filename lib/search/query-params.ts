import type {
  BinaryFilterKey,
  CampaignDeliveryKey,
  CampaignFundingKey,
  CampaignStatusKey,
  CampaignTrustKey,
  CommonAccessKey,
  CommonReceptionKey,
  CommonStatusKey,
  ContentTypeKey,
  IdeaCollaborationKey,
  IdeaPreviewKey,
  IdeaRiskKey,
  IdeaStageKey,
  RewardTypeKey,
  SearchParamsShape,
  SearchSortKey,
  SearchViewMode,
} from "@/lib/search-types";
import { MAX_PUBLIC_SEARCH_QUERY_LENGTH } from "@/lib/search/normalization";
import { normalizeSearchCategoryKey } from "@/lib/search/category-taxonomy";

type PublicSearchParamRecord = Record<string, string | string[] | undefined>;
type PublicSearchParamReader = { get(key: string): string | null };
export type PublicSearchParamSource = PublicSearchParamRecord | PublicSearchParamReader | undefined;

const sortKeys = ["relevant", "newest", "engagement", "growth", "popular"] as const satisfies readonly SearchSortKey[];
const viewKeys = ["grid", "list"] as const satisfies readonly SearchViewMode[];
const contentTypeKeys = ["all", "products", "ideas", "campaigns"] as const satisfies readonly ContentTypeKey[];
const ideaStageKeys = ["all", "raw", "mockup", "prototype", "testable", "launch"] as const satisfies readonly IdeaStageKey[];
const ideaPreviewKeys = ["all", "demo", "mockup", "prototype"] as const satisfies readonly IdeaPreviewKey[];
const binaryFilterKeys = ["all", "yes", "no"] as const satisfies readonly BinaryFilterKey[];
const ideaCollaborationKeys = ["all", "open", "interest"] as const satisfies readonly IdeaCollaborationKey[];
const ideaRiskKeys = ["all", "time", "technical", "production", "license", "delivery"] as const satisfies readonly IdeaRiskKey[];
const rewardTypeKeys = ["all", "discount", "credit", "early_access", "free_usage", "special_version"] as const satisfies readonly RewardTypeKey[];
const campaignStatusKeys = ["all", "active", "successful", "building", "delayed", "delivered", "ended"] as const satisfies readonly CampaignStatusKey[];
const campaignFundingKeys = ["all", "new", "growing", "near_goal", "completed"] as const satisfies readonly CampaignFundingKey[];
const campaignDeliveryKeys = ["all", "lt_1m", "1_3m", "gt_3m"] as const satisfies readonly CampaignDeliveryKey[];
const campaignTrustKeys = ["all", "verified_creator", "reviewed", "contracted", "staged_settlement"] as const satisfies readonly CampaignTrustKey[];
const commonStatusKeys = ["all", "ready", "testable", "funding", "building", "delivered"] as const satisfies readonly CommonStatusKey[];
const commonAccessKeys = ["all", "free", "trial", "demo", "iranian"] as const satisfies readonly CommonAccessKey[];
const commonReceptionKeys = ["all", "trending", "popular", "new"] as const satisfies readonly CommonReceptionKey[];

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function rawValue(source: PublicSearchParamSource, key: string) {
  if (!source) return undefined;
  // A `URLSearchParams` reader and a plain `searchParams` record both reach
  // here. `Record<string, …>` satisfies `"get" in source` through its index
  // signature, so the reader has to be detected by its callable `get`.
  const reader = source as PublicSearchParamReader;
  if (typeof reader.get === "function") return reader.get(key) ?? undefined;
  return firstValue((source as PublicSearchParamRecord)[key]);
}

function pickString(source: PublicSearchParamSource, key: string) {
  const value = rawValue(source, key);
  return value?.trim() || undefined;
}

function pickEnum<T extends string>(source: PublicSearchParamSource, key: string, allowed: readonly T[]): T | undefined {
  const value = pickString(source, key);
  return value && (allowed as readonly string[]).includes(value) ? value as T : undefined;
}

function pickFlag(source: PublicSearchParamSource, key: string) {
  return pickString(source, key) === "1" ? "1" : undefined;
}

export function cleanPublicSearchParams(source?: PublicSearchParamSource): SearchParamsShape {
  return {
    q: pickString(source, "q")?.slice(0, MAX_PUBLIC_SEARCH_QUERY_LENGTH),
    category: normalizeSearchCategoryKey(pickString(source, "category")),
    sort: pickString(source, "sort") === "views" ? "engagement" : pickEnum(source, "sort", sortKeys),
    view: pickEnum(source, "view", viewKeys),
    iranian: pickFlag(source, "iranian"),
    free: pickFlag(source, "free"),
    trial: pickFlag(source, "trial"),
    type: pickEnum(source, "type", contentTypeKeys),
    content: pickEnum(source, "content", contentTypeKeys),
    kind: pickEnum(source, "kind", contentTypeKeys),
    idea_stage: pickEnum(source, "idea_stage", ideaStageKeys),
    idea_preview: pickEnum(source, "idea_preview", ideaPreviewKeys),
    idea_testable: pickEnum(source, "idea_testable", binaryFilterKeys),
    idea_collaboration: pickEnum(source, "idea_collaboration", ideaCollaborationKeys),
    idea_risk: pickEnum(source, "idea_risk", ideaRiskKeys),
    reward_type: pickEnum(source, "reward_type", rewardTypeKeys),
    campaign_status: pickEnum(source, "campaign_status", campaignStatusKeys),
    campaign_funding: pickEnum(source, "campaign_funding", campaignFundingKeys),
    campaign_delivery: pickEnum(source, "campaign_delivery", campaignDeliveryKeys),
    campaign_trust: pickEnum(source, "campaign_trust", campaignTrustKeys),
    delayed: pickEnum(source, "delayed", binaryFilterKeys),
    status_group: pickEnum(source, "status_group", commonStatusKeys),
    access_type: pickEnum(source, "access_type", commonAccessKeys),
    reception: pickEnum(source, "reception", commonReceptionKeys),
  };
}

function boundedInteger(value: string | undefined, fallback: number, minimum: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.floor(parsed)));
}

export function parsePublicSearchPagination(source?: PublicSearchParamSource) {
  return {
    page: boundedInteger(rawValue(source, "page"), 1, 1, 10_000),
    pageSize: boundedInteger(rawValue(source, "pageSize"), 60, 10, 100),
  };
}
