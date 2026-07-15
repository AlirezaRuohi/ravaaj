import WeeklyDiscoveryClient, {
  type WeeklyItem,
} from "@/app/weekly-discovery/WeeklyDiscoveryClient";
import {
  dbGetWeeklyDiscoverySnapshot,
  type WeeklyDiscoverySnapshot,
} from "@/lib/data/weekly";
import {
  DEFAULT_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
  getWeeklyDiscoverySettings,
} from "@/lib/data/weekly-discovery-settings";
import { getCurrentWeeklyPeriod, type WeeklyPeriod } from "@/lib/data/weekly-period";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const INITIAL_WEEKLY_DISCOVERY_TIMEOUT_MS = 8_000;
const INITIAL_WEEKLY_SETTINGS_TIMEOUT_MS = 4_000;

type InitialWeeklyDiscovery = {
  items: WeeklyItem[];
  displayLimit: number;
  period: WeeklyPeriod;
  error: string;
};

function withTimeout<T>(
  task: Promise<T>,
  timeoutMs: number,
  fallback: T,
): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallback);
    }, timeoutMs);

    task.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        resolve(fallback);
      },
    );
  });
}

async function loadInitialWeeklyDiscovery(): Promise<InitialWeeklyDiscovery> {
  const unavailableSnapshot: WeeklyDiscoverySnapshot = {
    items: [],
    failedSources: ["products", "needs", "campaigns"],
    primarySourcesAvailable: 0,
  };

  const [snapshot, settings] = await Promise.all([
    withTimeout(
      dbGetWeeklyDiscoverySnapshot(),
      INITIAL_WEEKLY_DISCOVERY_TIMEOUT_MS,
      unavailableSnapshot,
    ),
    withTimeout(
      getWeeklyDiscoverySettings(),
      INITIAL_WEEKLY_SETTINGS_TIMEOUT_MS,
      {
        id: "weekly-discovery",
        displayLimit: DEFAULT_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
      },
    ),
  ]);

  const period = getCurrentWeeklyPeriod();

  if (snapshot.primarySourcesAvailable === 0) {
    return {
      items: [],
      displayLimit: settings.displayLimit,
      period,
      error: "دریافت کشف‌های این هفته انجام نشد. دوباره تلاش کن.",
    };
  }

  return {
    // همهٔ داده‌های واقعی برای آمار و کارت اشتراک به کلاینت داده می‌شوند؛
    // displayLimit فقط تعداد کارت‌های قابل‌نمایش در جدول را محدود می‌کند.
    items: snapshot.items,
    displayLimit: settings.displayLimit,
    period,
    error: "",
  };
}

export default async function WeeklyDiscoveryPage() {
  const initial = await loadInitialWeeklyDiscovery();

  return (
    <WeeklyDiscoveryClient
      initialItems={initial.items}
      initialDisplayLimit={initial.displayLimit}
      initialPeriod={initial.period}
      initialError={initial.error}
    />
  );
}
