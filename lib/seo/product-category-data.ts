import { ReviewStatus } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { INDEXABLE_DIGITAL_PRODUCT_FILTER } from "@/lib/seo/digital-products";
import {
  PRODUCT_CATEGORY_HUBS,
  filterEligibleCategoryProducts,
  getProductCategoryHub,
  hasEnoughCategoryContent,
  type ProductCategoryHub,
} from "@/lib/seo/product-category-hubs";

const SAMPLE_LIMIT = 80;
const PUBLIC_STATUSES = [ReviewStatus.approved, ReviewStatus.published];

export type QualifiedCategoryHub = {
  hub: ProductCategoryHub;
  products: ReturnType<typeof filterEligibleCategoryProducts>;
};

/**
 * Query approved digital products only; apply the same noindex decision as product pages.
 * Cache is request-scoped (React cache), never a stale global listing.
 */
export const getQualifiedProductCategoryHub = cache(async (slug: string | null | undefined): Promise<QualifiedCategoryHub | null> => {
  const hub = getProductCategoryHub(slug);
  if (!hub) return null;
  const candidates = await prisma.product.findMany({
    where: {
      status: { in: PUBLIC_STATUSES },
      category: { in: [...hub.aliases], mode: "insensitive" },
      AND: [INDEXABLE_DIGITAL_PRODUCT_FILTER],
    },
    select: {
      slug: true, title: true, kind: true, category: true,
      tagline: true, description: true, metadata: true, updatedAt: true,
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: SAMPLE_LIMIT,
  });
  const products = filterEligibleCategoryProducts(hub, candidates);
  return hasEnoughCategoryContent(products) ? { hub, products } : null;
});

export const listQualifiedProductCategoryHubs = cache(async (): Promise<QualifiedCategoryHub[]> => {
  const results = await Promise.allSettled(
    PRODUCT_CATEGORY_HUBS.map((hub) => getQualifiedProductCategoryHub(hub.slug)),
  );
  return results.flatMap((result, index) => {
    if (result.status === "rejected") {
      console.error("[seo:category-hub] public listing unavailable", PRODUCT_CATEGORY_HUBS[index].slug, result.reason);
      return [];
    }
    return result.value ? [result.value] : [];
  });
});
