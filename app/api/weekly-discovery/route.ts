import { NextResponse } from "next/server";
import { dbGetWeeklyDiscovery } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const [items, settings] = await Promise.all([
    dbGetWeeklyDiscovery(),
    getWeeklyDiscoverySettings(),
  ]);
  return NextResponse.json({ items, settings: { displayLimit: settings.displayLimit } });
}
