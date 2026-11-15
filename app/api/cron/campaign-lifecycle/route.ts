import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return withPublicDiscoveryMutation(async () => {
  return NextResponse.json(
    {
      ok: false,
      error: "این Cron منسوخ شده است. همه کارهای دوره‌ای فقط از /api/cron/daily-maintenance اجرا می‌شوند.",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );

  });
}
