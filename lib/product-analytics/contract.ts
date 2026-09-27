export const PRODUCT_EVENT_TYPES = [
  "view_product",
  "impression_card_product",
  "click_card_product",
  "click_outbound_product",
  "intent_share_product",
  "success_copy_share_product",
  "success_native_share_product",
] as const;

export type ProductAnalyticsEventType = (typeof PRODUCT_EVENT_TYPES)[number];

export const DISCOVERY_PLACEMENTS = [
  "direct",
  "home",
  "products",
  "search",
  "category",
  "related",
  "maker",
  "sponsored",
  "unknown",
] as const;

export type DiscoveryPlacement = (typeof DISCOVERY_PLACEMENTS)[number];

export type ProductAnalyticsContext = {
  anonymousId: string;
  sessionId: string;
  entryPath: string;
  entryAt: string;
  referrerHost: string | null;
  acquisitionChannel: "search" | "social" | "referral" | "campaign" | "direct_or_unknown";
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  discoveryPlacement?: DiscoveryPlacement | null;
  discoveryPath?: string | null;
  placementId?: string | null;
  discoveryAt?: string | null;
};

export type ProductAnalyticsBrowserEvent = {
  eventId: string;
  schemaVersion: 1;
  eventType: ProductAnalyticsEventType;
  productId?: string;
  productSlug?: string;
  pageViewId?: string;
  exposureId?: string;
  occurredAt: string;
  targetKind?: "website" | "demo" | "primary" | "share";
  promotionOrderId?: string;
  context: ProductAnalyticsContext;
};
