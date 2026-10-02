import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";

// Shared public campaign contracts. Runtime campaign data always comes from
// Prisma through lib/data/campaigns.ts; this module deliberately has no demo
// records or secondary data source.
export type HamrahiMedia = {
  id: string;
  type: "image" | "video";
  src: string;
  poster?: string;
  title: string;
  alt: string;
  duration?: string;
};

export type HamrahiSupportPackage = {
  id: string;
  title: string;
  price: string;
  description?: string;
  delivery?: string;
  perks?: string[];
  category?: "starter" | "popular" | "vip";
  limit?: number;
  claimed?: number;
  remaining?: number;
  soldOut?: boolean;
  kind?: "physical" | "digital" | "service" | "access" | "donation";
  requiresShipping?: boolean;
  perUserLimit?: number;
  shippingCost?: number;
  pickupInstructions?: string;
};

export type HamrahiAudienceItem = {
  id: string;
  title: string;
  description?: string;
};

export type HamrahiLinkedItem = {
  slug: string;
  title: string;
  subtitle?: string;
  image?: string;
};

export type HamrahiSummary = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  stage: string;
  gift: string;
  badges: string[];
  image: string;
  tone: "shop" | "education" | "travel" | "city" | "code" | "price" | "booking" | "plant";
  maker: string;
  makerRole: string;
  avatar: string;
  ownerAvatar?: string;
  publisher?: PublicPublisherSummary | null;
  collected: number;
  goal: number;
  companions: number;
  daysLeft: number;
  createdAt: string;
  verified?: boolean;
  gallery?: HamrahiMedia[];
  videoUrl?: string;
  videoPosterUrl?: string;
  supportPackages?: HamrahiSupportPackage[];
  campaignType?: string;
  fundingModel?: string;
  minPledge?: number;
  paymentEnabled?: boolean;
  refundPolicy?: string;
  suitableFor?: HamrahiAudienceItem[];
  suitableForDescription?: string;
  risks?: string;
  deliveryDate?: string;
  endsAt?: string;
  durationDays?: number;
  lifecycleStatus?: string;
  fundStatus?: string;
  discussionsClosed?: boolean;
  linkedNeed?: HamrahiLinkedItem;
  linkedProduct?: HamrahiLinkedItem;
};

export function formatToman(value: number) {
  return `${new Intl.NumberFormat("fa-IR").format(value)} تومان`;
}
