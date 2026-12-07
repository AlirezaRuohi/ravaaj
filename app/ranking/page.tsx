import RankingClient, { type RankingItem } from "./RankingClient";
import RankingHistory from "./RankingHistory";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { publicWeeklyItems } from "@/lib/data/public-discovery-metrics";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";
import { dbListProducts } from "@/lib/data/products";
import { publicReadCache } from "@/lib/cache/public-discovery";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Preview deployments can intentionally have restricted database access. Keep
// the page useful there by reading the same public weekly feed from production
// only when the local snapshot is unavailable. Production still prefers the DB.
const PRODUCTION_WEEKLY_API = "https://ravaaj.ir/api/weekly-discovery";
const PRODUCTION_PRODUCTS_API = "https://ravaaj.ir/api/products?page=1&pageSize=12&sort=popular";

type WeeklyApiResponse = {
  status?: string;
  items?: RankingItem[];
  period?: {
    label?: string;
    dateRange?: string;
  };
};

type PublicProductFallback = {
  name?: string;
  slug?: string;
  tagline?: string;
  description?: string;
  cover?: string;
  supportCount?: number;
  voteCount?: number;
  discussionCount?: number;
  rank?: number;
  growthScore?: number;
  growthPercent?: number;
};

type ProductsApiResponse = {
  products?: PublicProductFallback[];
};

function mapProductsToRanking(products: PublicProductFallback[]): RankingItem[] {
  return products
    .filter((product) => Boolean(product.name?.trim() && product.slug?.trim()))
    .map((product, index) => ({
      id: index + 1,
      type: "product" as const,
      title: product.name!.trim(),
      creator: "محصول رواج",
      description: product.tagline?.trim() || product.description?.trim() || "محصول ثبت‌شده در رواج",
      likes: Math.max(0, Number(product.supportCount || 0) + Number(product.voteCount || 0)),
      comments: Math.max(0, Number(product.discussionCount || 0)),
      buyIntent: Math.max(0, Number(product.supportCount || 0)),
      growth: Number.isFinite(Number(product.growthPercent)) ? Math.min(100, Math.max(0, Math.round(Number(product.growthPercent)))) : 0,
      growthTrend: "unknown" as const,
      score: Math.max(0, Math.round(Number(product.growthScore || 0))),
      emoji: "",
      image: product.cover?.trim() || "",
      imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
      href: `/products/${product.slug!.trim()}`,
    }));
}

async function loadLocalPopularProducts() {
  if (!process.env.DATABASE_URL) return [] as RankingItem[];
  try {
    const products = await dbListProducts({ page: 1, pageSize: 12, sort: "popular" });
    return mapProductsToRanking(products);
  } catch (error) {
    console.error("[ranking:page] popular product fallback failed", error);
    return [] as RankingItem[];
  }
}

async function loadProductionPopularProducts() {
  try {
    const response = await fetch(PRODUCTION_PRODUCTS_API, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [] as RankingItem[];
    const payload = (await response.json()) as ProductsApiResponse;
    return mapProductsToRanking(Array.isArray(payload.products) ? payload.products : []);
  } catch (error) {
    console.error("[ranking:page] production product fallback failed", error);
    return [] as RankingItem[];
  }
}

async function loadProductionFallback() {
  try {
    const response = await fetch(PRODUCTION_WEEKLY_API, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const payload = (await response.json()) as WeeklyApiResponse;
      const items = Array.isArray(payload.items) ? payload.items : [];
      if (items.length) {
        return {
          items,
          period: {
            label: payload.period?.label || "این هفته",
            dateRange: payload.period?.dateRange || "",
          },
        };
      }
    }
  } catch (error) {
    console.error("[ranking:page] production weekly fallback failed", error);
  }

  const popularItems = await loadProductionPopularProducts();
  if (!popularItems.length) return null;
  const period = getCurrentWeeklyPeriod();
  return {
    items: popularItems,
    period: {
      label: period.label,
      dateRange: period.dateRange,
    },
  };
}

async function loadRankingData() {
  const currentPeriod = getCurrentWeeklyPeriod();

  if (process.env.DATABASE_URL) {
    try {
      const snapshot = await dbGetWeeklyDiscoverySnapshot();
      if (snapshot.primarySourcesAvailable > 0 && snapshot.items.length > 0) {
        return {
          items: publicWeeklyItems(snapshot.items) as RankingItem[],
          period: {
            label: currentPeriod.label,
            dateRange: currentPeriod.dateRange,
          },
          degraded: snapshot.failedSources.length > 0,
          loadError: "",
        };
      }

      // A new weekly window can legitimately start with no activity yet. In that
      // case keep the ranking page populated with real public Rawag products
      // instead of rendering an empty screen until the first weekly event lands.
      const popularItems = await loadLocalPopularProducts();
      if (popularItems.length) {
        return {
          items: popularItems,
          period: {
            label: currentPeriod.label,
            dateRange: currentPeriod.dateRange,
          },
          degraded: true,
          loadError: "",
        };
      }
    } catch (error) {
      console.error("[ranking:page] local weekly ranking failed", error);
    }
  }

  const fallback = await loadProductionFallback();
  if (fallback) {
    return {
      items: fallback.items,
      period: fallback.period,
      degraded: !process.env.DATABASE_URL,
      loadError: "",
    };
  }

  return {
    items: [] as RankingItem[],
    period: {
      label: currentPeriod.label,
      dateRange: currentPeriod.dateRange,
    },
    degraded: true,
    loadError: "داده‌های رتبه‌بندی فعلاً در دسترس نیستند. کمی بعد دوباره تلاش کن.",
  };
}

const getCachedRankingData = publicReadCache("ranking-page", loadRankingData, 15);

export default async function RankingPage() {
  const ranking = await getCachedRankingData();
  return (
    <>
      <RankingClient
        initialItems={ranking.items}
        period={ranking.period}
        degraded={ranking.degraded}
        loadError={ranking.loadError}
      />
      <RankingHistory templateItems={ranking.items} />
    </>
  );
}
