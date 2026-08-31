import { NextResponse } from "next/server";
import { getPublicSystemStatus } from "@/lib/observability/public-system-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getPublicSystemStatus();

  return NextResponse.json(status, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
