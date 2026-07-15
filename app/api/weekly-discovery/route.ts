import { NextResponse } from "next/server";
import { dbGetWeeklyDiscoverySnapshot } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";

export const dynamic = "force-dynamic";

const WEEKLY_SETTINGS_TIMEOUT_MS = 4000;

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
      return NextResponse.json(
        {
          status: "error",
          error: "داده‌های جعبه کشف فعلاً در دسترس نیستند.",
          requestId,
          items: [],
          settings: { displayLimit: settings.displayLimit },
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      status: "ok",
      items: snapshot.items.slice(0, settings.displayLimit),
      settings: { displayLimit: settings.displayLimit },
      degraded: snapshot.failedSources.length > 0,
    });
  } catch (error) {
    console.error("Weekly discovery request failed", { requestId, error });
    return NextResponse.json(
      {
        status: "error",
        error: "بارگذاری جعبه کشف انجام نشد.",
        requestId,
        items: [],
        settings: { displayLimit: 10 },
      },
      { status: 503 },
    );
  }
}
