import type { ProductSummary } from "@/lib/data/products";

export const RECOMMENDED_PRODUCT_COUNT = 12;

export type RecommendedProductParticipant = { name: string; avatar?: string | null };

export type RecommendedProduct = Pick<ProductSummary,
  | "slug" | "name" | "kind" | "primaryKind" | "category" | "cover" | "icon"
  | "supportCount" | "discussionCount" | "growthPercent" | "tags" | "badges"
  | "isLandingFeatured" | "publisher"
> & {
  subtitle: string;
  rank?: number;
  participants?: RecommendedProductParticipant[];
  participantCount?: number;
};

export type RecommendedProductCandidate = Omit<RecommendedProduct, "subtitle"> &
  Pick<ProductSummary, "tagline" | "description" | "growthRank" | "growthScore" | "rank">;

export function toRecommendedProduct(product: RecommendedProductCandidate): RecommendedProduct {
  return {
    slug: product.slug,
    name: product.name,
    subtitle: product.tagline || product.description || "بدون توضیح",
    kind: product.kind,
    primaryKind: product.primaryKind,
    category: product.category,
    cover: product.cover,
    icon: product.icon,
    supportCount: product.supportCount,
    discussionCount: product.discussionCount,
    growthPercent: product.growthPercent,
    rank: product.rank,
    participants: product.participants,
    participantCount: product.participantCount,
    tags: product.tags,
    badges: product.badges,
    isLandingFeatured: product.isLandingFeatured,
    publisher: product.publisher,
  };
}

export function selectRecommendedProducts(candidates: readonly RecommendedProductCandidate[]) {
  return [...candidates]
    .sort((a, b) =>
      (Number(a.growthRank ?? 999) - Number(b.growthRank ?? 999)) ||
      (Number(b.growthScore ?? 0) - Number(a.growthScore ?? 0)) ||
      (Number(a.rank ?? 999) - Number(b.rank ?? 999)))
    .slice(0, RECOMMENDED_PRODUCT_COUNT)
    .map(toRecommendedProduct);
}
