import { NextResponse } from "next/server";
import { publicActiveGrowthBoosts } from "@/lib/revenue/plus-v2-growth";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const items = await publicActiveGrowthBoosts();
    return NextResponse.json({ ok: true, items }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) {
      return NextResponse.json({ ok: true, items: [], degraded: true }, { headers: { "Cache-Control": "public, s-maxage=30" } });
    }
    console.error("[plus-v2-growth-boosts] unavailable");
    return NextResponse.json({ ok: false, items: [] }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
