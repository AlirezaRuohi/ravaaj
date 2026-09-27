import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getProductAnalyticsSummary, parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.analytics.products") || !hasPermission(session, "products.view")) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (!productAnalyticsAdminEnabled()) return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  try {
    const range = parseAnalyticsRange(new URL(request.url).searchParams);
    const data = await getProductAnalyticsSummary((await params).id, range);
    if (!data) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "INVALID_REQUEST" }, { status: 400 });
  }
}
