import type { LucideIcon } from "lucide-react";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import type { CategoryKey } from "@/lib/search/category-taxonomy";

export type { CategoryKey } from "@/lib/search/category-taxonomy";

export type ContentTypeKey = "all" | "products" | "ideas" | "campaigns";

export type SearchSortKey =
  | "relevant"
  | "newest"
  | "engagement"
  | "growth"
  | "popular";

export type SearchViewMode = "grid" | "list";

export type CommonStatusKey =
  | "all"
  | "ready"
  | "testable"
  | "funding"
  | "building"
  | "delivered";

export type CommonAccessKey = "all" | "free" | "trial" | "demo" | "iranian";

export type CommonReceptionKey = "all" | "trending" | "popular" | "new";

export type IdeaStageKey =
  | "all"
  | "raw"
  | "mockup"
  | "prototype"
  | "testable"
  | "launch";

export type IdeaPreviewKey = "all" | "demo" | "mockup" | "prototype";

export type BinaryFilterKey = "all" | "yes" | "no";

export type IdeaCollaborationKey = "all" | "open" | "interest";

export type IdeaRiskKey =
  | "all"
  | "time"
  | "technical"
  | "production"
  | "license"
  | "delivery";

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

export type CampaignFundingKey =
  | "all"
  | "new"
  | "growing"
  | "near_goal"
  | "completed";

export type CampaignDeliveryKey = "all" | "lt_1m" | "1_3m" | "gt_3m";

export type CampaignTrustKey =
  | "all"
  | "verified_creator"
  | "reviewed"
  | "contracted"
  | "staged_settlement";

export type SearchableItem = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl?: string | null;
  imageAlt?: string;
  category: Exclude<CategoryKey, "all">;
  tags: string[];
  keywords: string[];
  priceLabel: string;
  /** Legacy compatibility only; public search responses do not send view counts. */
  views?: number;
  comments: number;
  growth: number;
  popularity: number;
  createdAt: string;
  isVerified?: boolean;
  isFeatured?: boolean;
  isIranian?: boolean;
  isFree?: boolean;
  hasTrial?: boolean;
  publisher?: PublicPublisherSummary | null;
  kind?: ContentTypeKey | "product" | "idea" | "campaign";
  type?: ContentTypeKey | "product" | "idea" | "campaign";
  itemType?: ContentTypeKey | "product" | "idea" | "campaign";
  contentType?: ContentTypeKey | "product" | "idea" | "campaign";
  status?: string;
  stage?: string;

  // Idea-specific public filters
  ideaStage?: Exclude<IdeaStageKey, "all">;
  ideaPreview?: Exclude<IdeaPreviewKey, "all">;
  hasDemo?: boolean;
  hasMockup?: boolean;
  hasPrototype?: boolean;
  isTestable?: boolean;
  isCampaignable?: boolean;
  isCollaborationOpen?: boolean;
  isInterestOnly?: boolean;
  riskType?: Exclude<IdeaRiskKey, "all">;
  rewardType?: Exclude<RewardTypeKey, "all">;
  rewardLabel?: string;
  interestedCount?: number;
  testerCount?: number;
  willingToPayCount?: number;

  // Campaign-specific public filters
  campaignStatus?: Exclude<CampaignStatusKey, "all">;
  fundingLevel?: Exclude<CampaignFundingKey, "all">;
  fundingPercent?: number;
  progressPercent?: number;
  raisedAmount?: number | string;
  targetAmount?: number | string;
  supporters?: number;
  backers?: number;
  deliveryTime?: Exclude<CampaignDeliveryKey, "all">;
  trustLevel?: Exclude<CampaignTrustKey, "all">;
  hasDelay?: boolean;

  // Shared normalized filters for the combined "all" view
  statusGroup?: Exclude<CommonStatusKey, "all">;
  accessType?: Exclude<CommonAccessKey, "all">;
  reception?: Exclude<CommonReceptionKey, "all">;

  visual: {
    from: string;
    to: string;
    icon: "check" | "cards" | "box" | "chat" | "grid" | "rhino" | "code";
  };
};

export type SearchCategory = {
  key: CategoryKey;
  label: string;
  icon?: LucideIcon;
};

export type SearchParamsShape = {
  q?: string;
  category?: CategoryKey;
  sort?: SearchSortKey;
  view?: SearchViewMode;
  type?: ContentTypeKey;
  content?: ContentTypeKey;
  kind?: ContentTypeKey;
  iranian?: string;
  free?: string;
  trial?: string;
  idea_stage?: IdeaStageKey;
  idea_preview?: IdeaPreviewKey;
  idea_testable?: BinaryFilterKey;
  idea_collaboration?: IdeaCollaborationKey;
  idea_risk?: IdeaRiskKey;
  reward_type?: RewardTypeKey;
  campaign_status?: CampaignStatusKey;
  campaign_funding?: CampaignFundingKey;
  campaign_delivery?: CampaignDeliveryKey;
  campaign_trust?: CampaignTrustKey;
  delayed?: BinaryFilterKey;
  status_group?: CommonStatusKey;
  access_type?: CommonAccessKey;
  reception?: CommonReceptionKey;
};
