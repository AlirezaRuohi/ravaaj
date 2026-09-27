import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import {
  productAnalyticsAdminEnabled,
  productAnalyticsIngestionEnabled,
} from "@/lib/product-analytics/flags";
import { getProductAnalyticsCollectionSignals } from "@/lib/product-analytics/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (
    !hasPermission(session, "view.analytics.products") ||
    !hasPermission(session, "products.view")
  ) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  if (!productAnalyticsAdminEnabled()) {
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  }

  return NextResponse.json({
    flags: {
      ingestionEnabled: productAnalyticsIngestionEnabled(),
      adminEnabled: true,
    },
    signals: await getProductAnalyticsCollectionSignals(),
  });
}
