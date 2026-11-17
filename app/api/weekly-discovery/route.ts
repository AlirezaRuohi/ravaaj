import { NextResponse } from "next/server";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { publicWeeklyItems } from "@/lib/data/public-discovery-metrics";
import { getWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";

export const revalidate = 60;

const WEEKLY_SETTINGS_TIMEOUT_MS = 4000;
const PUBLIC_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";

async function getBoundedWeeklySettings() {
  const task = getWeeklyDiscoverySettings();
  return new Promise<{ displayLimit: number }>((resolve, reject) => {
    const timeoutId = setTimeout(() => resolve({ displayLimit: 10 }), WEEKLY_SETTINGS_TIMEOUT_MS);
    task.then(
      (settings) => {
        clearTimeout(timeoutId);
        resolve(settings);
      },
      (error) => {
        clearTimeout(timeoutId);
        reject(error);
      },
    );
  });
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": PUBLIC_CACHE_CONTROL,
    },
  });
}

export async function GET() {
  const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();

  try {
    const [snapshot, settings] = await Promise.all([
      dbGetWeeklyDiscoverySnapshot(),
      getBoundedWeeklySettings(),
    ]);

    if (snapshot.primarySourcesAvailable === 0) {
      console.error("Weekly discovery has no available primary data source", {
        requestId,
        failedSources: snapshot.failedSources,
      });
      return json(
        {
          status: "error",
          error: "داده‌های جعبه کشف فعلاً در دسترس نیستند.",
          requestId,
          items: [],
          settings: { displayLimit: settings.displayLimit },
          period: getCurrentWeeklyPeriod(),
          generatedAt: snapshot.generatedAt,
        },
        503,
      );
    }

    return json({
      status: "ok",
      // Ranking is already normalized and ordered on the server. The client
      // only applies the administrator's display limit and visual filters.
      items: publicWeeklyItems(snapshot.items),
      settings: { displayLimit: settings.displayLimit },
      period: getCurrentWeeklyPeriod(),
      generatedAt: snapshot.generatedAt,
      degraded: snapshot.failedSources.length > 0,
      failedSources: snapshot.failedSources,
    });
  } catch (error) {
    console.error("Weekly discovery request failed", { requestId, error });
    return json(
      {
        status: "error",
        error: "بارگذاری جعبه کشف انجام نشد.",
        requestId,
        items: [],
        settings: { displayLimit: 10 },
        period: getCurrentWeeklyPeriod(),
      },
      503,
    );
  }
}
