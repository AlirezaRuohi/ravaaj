import type { LucideIcon } from "lucide-react";
import type { SearchableItem, SearchParamsShape } from "@/lib/search-types";

export type ContentTypeKey = "all" | "products" | "ideas" | "campaigns";
export type IdeaStageKey = "all" | "raw" | "mockup" | "prototype" | "testable" | "launch";
export type IdeaPreviewKey = "all" | "demo" | "mockup" | "prototype";
export type BinaryFilterKey = "all" | "yes" | "no";
export type IdeaCollaborationKey = "all" | "open" | "interest";
export type IdeaRiskKey = "all" | "time" | "technical" | "production" | "license" | "delivery";
export type RewardTypeKey =
  | "all"
  | "discount"
  | "credit"
  | "early_access"
  | "free_usage"
  | "special_version";
export type CampaignStatusKey =
  | "all"
  | "active"
  | "successful"
  | "building"
  | "delayed"
  | "delivered"
  | "ended";
export type CampaignFundingKey = "all" | "new" | "growing" | "near_goal" | "completed";
export type CampaignDeliveryKey = "all" | "lt_1m" | "1_3m" | "gt_3m";
export type CampaignTrustKey =
  | "all"
  | "verified_creator"
  | "reviewed"
  | "contracted"
  | "staged_settlement";
export type CommonStatusKey = "all" | "ready" | "testable" | "funding" | "building" | "delivered";
export type CommonAccessKey = "all" | "free" | "trial" | "demo" | "iranian";
export type CommonReceptionKey = "all" | "trending" | "popular" | "new";

export type ExtendedSearchParamsShape = SearchParamsShape & {
  type?: string;
  content?: string;
  kind?: string;
  idea_stage?: string;
  idea_preview?: string;
  idea_testable?: string;
  idea_collaboration?: string;
  idea_risk?: string;
  reward_type?: string;
  campaign_status?: string;
  campaign_funding?: string;
  campaign_delivery?: string;
  campaign_trust?: string;
  delayed?: string;
  status_group?: string;
  access_type?: string;
  reception?: string;
};

export type RavajSearchItem = SearchableItem & {
  kind?: string;
  type?: string;
  itemType?: string;
  contentType?: string;
  status?: string;
  stage?: string;
  ideaStage?: IdeaStageKey | string;
  ideaPreview?: IdeaPreviewKey | string;
  campaignStatus?: CampaignStatusKey | string;
  hasDemo?: boolean;
  hasMockup?: boolean;
  hasPrototype?: boolean;
  isTestable?: boolean;
  isCampaignable?: boolean;
  isCollaborationOpen?: boolean;
  isInterestOnly?: boolean;
  riskType?: IdeaRiskKey | string;
  rewardType?: RewardTypeKey | string;
  fundingLevel?: CampaignFundingKey | string;
  deliveryTime?: CampaignDeliveryKey | string;
  trustLevel?: CampaignTrustKey | string;
  hasDelay?: boolean;
  fundingPercent?: number;
  progressPercent?: number;
  raisedAmount?: number | string;
  targetAmount?: number | string;
  supporters?: number;
  backers?: number;
  rewardLabel?: string;
  interestedCount?: number;
  testerCount?: number;
  feedbackCount?: number;
  willingToPayCount?: number;
  deliveryLabel?: string;
  supportAmountLabel?: string;
  daysLeft?: number;
  statusGroup?: CommonStatusKey | string;
  accessType?: CommonAccessKey | string;
  reception?: CommonReceptionKey | string;
};

export type RavajSearchPageProps = {
  items: RavajSearchItem[];
  searchPageInfo?: {
    page: number;
    pageSize: number;
    hasMore: boolean;
    totals: { products: number; ideas: number; campaigns: number; all: number };
  };
  searchParams?: ExtendedSearchParamsShape;
  bannerImageSrc?: string;
};

export type ContentTypeItem = {
  key: ContentTypeKey;
  label: string;
  singular: string;
  icon: LucideIcon;
  description: string;
};

export type FilterOption<T extends string = string> = {
  key: T;
  label: string;
};
