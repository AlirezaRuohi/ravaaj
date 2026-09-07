import { NextResponse } from "next/server";
import { getPublicSystemStatus } from "@/lib/observability/public-system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPublicSystemStatus();

  return NextResponse.json(status, {
    status: 200,
    headers: {
      // Status data is public and already deduplicated by the server Data Cache.
      // Let Vercel's edge absorb repeated visitors instead of waking the origin.
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
