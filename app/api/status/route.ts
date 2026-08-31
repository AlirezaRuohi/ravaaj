import { NextResponse } from "next/server";
import { getPublicSystemStatus } from "@/lib/observability/public-system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPublicSystemStatus();

  return NextResponse.json(status, {
    status: 200,
    headers: {
      // The expensive probes are cached inside getPublicSystemStatus. Do not let
      // a CDN stale-while-revalidate layer keep checkedAt frozen for minutes.
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex",
    },
  });
}
