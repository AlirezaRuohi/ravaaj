import { NextResponse } from "next/server";
import { getPublicStatusSummary } from "@/lib/observability/public-system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPublicStatusSummary();

  return NextResponse.json(status, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
      "X-Robots-Tag": "noindex",
    },
  });
}
