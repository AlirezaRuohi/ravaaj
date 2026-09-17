import RankingClient, { type RankingItem } from "./RankingClient";
import RankingHistory from "./RankingHistory";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";
import { getRankingHistoryWeeks } from "@/lib/data/ranking-history";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Preview deployments can intentionally have restricted database access. Keep
// the page useful there by reading the same public weekly feed from production
// only when the local snapshot is unavailable. Production still prefers the DB.
const PRODUCTION_WEEKLY_API = "https://rawag.ir/api/weekly-discovery";

type WeeklyApiResponse = {
  status?: string;
  items?: RankingItem[];
  period?: {
    label?: string;
    dateRange?: string;
  };
};

async function loadProductionFallback() {
  try {
    const response = await fetch(PRODUCTION_WEEKLY_API, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as WeeklyApiResponse;
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) return null;
    return {
      items,
      period: {
        label: payload.period?.label || "این هفته",
        dateRange: payload.period?.dateRange || "",
      },
    };
  } catch (error) {
    console.error("[ranking:page] production weekly fallback failed", error);
    return null;
  }
}

async function loadRankingData() {
  const currentPeriod = getCurrentWeeklyPeriod();

  if (process.env.DATABASE_URL) {
    try {
      const snapshot = await dbGetWeeklyDiscoverySnapshot();
      if (snapshot.primarySourcesAvailable > 0 && snapshot.items.length > 0) {
        return {
          items: snapshot.items as RankingItem[],
          period: {
            label: currentPeriod.label,
            dateRange: currentPeriod.dateRange,
          },
          degraded: snapshot.failedSources.length > 0,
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

export default async function RankingPage() {
  const [ranking, initialHistory] = await Promise.all([
    loadRankingData(),
    getRankingHistoryWeeks(1, 5),
  ]);

  return (
    <>
      <RankingClient
        initialItems={ranking.items}
        period={ranking.period}
        degraded={ranking.degraded}
        loadError={ranking.loadError}
      />
      <RankingHistory initialWeeks={initialHistory} templateItems={ranking.items} />
    </>
  );
}
