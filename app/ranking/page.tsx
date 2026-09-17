import RankingClient, { type RankingProduct } from "./RankingClient";
import { dbCountProducts, dbListProducts, type ProductSummary } from "@/lib/data/products";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LEADERBOARD_LIMIT = 60;

function toRankingProduct(product: ProductSummary): RankingProduct {
  return {
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    description: product.shortDescription || product.description,
    kind: product.kind,
    status: product.status,
    category: product.category,
    cover: product.cover,
    icon: product.icon,
    supportCount: product.supportCount,
    discussionCount: product.discussionCount,
    followerCount: product.followerCount,
    voteCount: product.voteCount,
    rank: product.rank,
    growthRank: product.growthRank,
    growthScore: product.growthScore,
    growthPercent: product.growthPercent,
    releasedAt: product.releasedAt,
    tags: product.tags || [],
  };
}

async function loadRankingData(): Promise<{
  products: RankingProduct[];
  totalProducts: number;
  loadError: string;
}> {
  try {
    const [products, totalProducts] = await Promise.all([
      dbListProducts({ page: 1, pageSize: LEADERBOARD_LIMIT, sort: "popular" }),
      dbCountProducts(),
    ]);

    return {
      products: products.map(toRankingProduct),
      totalProducts,
      loadError: "",
    };
  } catch (error) {
    console.error("[ranking:page] failed to load leaderboard", error);
    return {
      products: [],
      totalProducts: 0,
      loadError: "بارگذاری رتبه‌بندی انجام نشد. لطفاً کمی بعد دوباره تلاش کن.",
    };
  }
}

export default async function RankingPage() {
  const { products, totalProducts, loadError } = await loadRankingData();

  return (
    <RankingClient
      initialProducts={products}
      totalProducts={totalProducts}
      loadError={loadError}
      leaderboardLimit={LEADERBOARD_LIMIT}
    />
  );
}
