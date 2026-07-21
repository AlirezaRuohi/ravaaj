import RavajSearchPage from "@/components/ravaj-search-page";
import { dbListPublicSearchPage } from "@/lib/data/public-search";
import type {
  BinaryFilterKey,
  CampaignDeliveryKey,
  CampaignFundingKey,
  CampaignStatusKey,
  CampaignTrustKey,
  CategoryKey,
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

type SearchPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const categoryKeys = ["all", "tools", "apps", "websites", "physical", "ai"] as const satisfies readonly CategoryKey[];
const sortKeys = ["relevant", "newest", "views", "growth", "popular"] as const satisfies readonly SearchSortKey[];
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

function firstSearchValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function pickString(
  params: Record<string, string | string[] | undefined> | undefined,
  key: string,
) {
  const value = firstSearchValue(params?.[key]);
  return value && value.trim() ? value : undefined;
}

function pickEnum<T extends string>(
  params: Record<string, string | string[] | undefined> | undefined,
  key: string,
  allowed: readonly T[],
): T | undefined {
  const value = pickString(params, key);
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

function cleanSearchParams(
  params?: Record<string, string | string[] | undefined>,
): SearchParamsShape {
  return {
    q: pickString(params, "q")?.slice(0, MAX_PUBLIC_SEARCH_QUERY_LENGTH),
    category: pickEnum(params, "category", categoryKeys),
    sort: pickEnum(params, "sort", sortKeys),
    view: pickEnum(params, "view", viewKeys),
    iranian: pickString(params, "iranian"),
    free: pickString(params, "free"),
    trial: pickString(params, "trial"),
    type: pickEnum(params, "type", contentTypeKeys),
    content: pickEnum(params, "content", contentTypeKeys),
    kind: pickEnum(params, "kind", contentTypeKeys),
    idea_stage: pickEnum(params, "idea_stage", ideaStageKeys),
    idea_preview: pickEnum(params, "idea_preview", ideaPreviewKeys),
    idea_testable: pickEnum(params, "idea_testable", binaryFilterKeys),
    idea_collaboration: pickEnum(params, "idea_collaboration", ideaCollaborationKeys),
    idea_risk: pickEnum(params, "idea_risk", ideaRiskKeys),
    reward_type: pickEnum(params, "reward_type", rewardTypeKeys),
    campaign_status: pickEnum(params, "campaign_status", campaignStatusKeys),
    campaign_funding: pickEnum(params, "campaign_funding", campaignFundingKeys),
    campaign_delivery: pickEnum(params, "campaign_delivery", campaignDeliveryKeys),
    campaign_trust: pickEnum(params, "campaign_trust", campaignTrustKeys),
    delayed: pickEnum(params, "delayed", binaryFilterKeys),
    status_group: pickEnum(params, "status_group", commonStatusKeys),
    access_type: pickEnum(params, "access_type", commonAccessKeys),
    reception: pickEnum(params, "reception", commonReceptionKeys),
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const cleanedParams = cleanSearchParams(params);

  const firstPage = await dbListPublicSearchPage({ ...cleanedParams, page: 1, pageSize: 60 });
  return (
    <RavajSearchPage
      items={firstPage.items}
      searchPageInfo={{
        page: firstPage.page,
        pageSize: firstPage.pageSize,
        hasMore: firstPage.hasMore,
        totals: firstPage.totals,
      }}
      searchParams={cleanedParams}
      bannerImageSrc="/images/search-banner.svg"
    />
  );
}
