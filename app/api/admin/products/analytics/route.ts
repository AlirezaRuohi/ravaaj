import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess, hasPermission } from "@/lib/auth/admin-rbac";
import { listProductAnalytics, parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.analytics.products") || !hasPermission(session, "products.view")) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (!productAnalyticsAdminEnabled()) return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  const url = new URL(request.url);
  const rawPage = Number(url.searchParams.get("page") || 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawPageSize = Number(url.searchParams.get("pageSize"));
  const pageSize = [25, 50, 100].includes(rawPageSize) ? rawPageSize : 25;
  const direction = url.searchParams.get("direction") === "asc" ? "asc" : "desc";
  try {
    const range = parseAnalyticsRange(url.searchParams);
    const data = await listProductAnalytics({
      q: url.searchParams.get("q") || "",
      status: url.searchParams.get("status") || "",
      category: url.searchParams.get("category") || "",
      owner: url.searchParams.get("owner") || "",
      metricFilter: url.searchParams.get("metricFilter") || "",
      source: url.searchParams.get("source") || "",
      coverageFilter: url.searchParams.get("coverage") || "",
      publishedFrom: url.searchParams.get("publishedFrom") || "",
      publishedTo: url.searchParams.get("publishedTo") || "",
      sort: url.searchParams.get("sort") || "updatedAt",
      direction,
      page,
      pageSize,
      range,
    });
    return NextResponse.json({
      ...data,
      page,
      pageSize,
      capabilities: {
        bulkApprove:
          hasPermission(session, "products.approve") &&
          hasPermission(session, "products.edit_review"),
        bulkPause:
          hasPermission(session, "products.pause") &&
          hasPermission(session, "products.edit_review"),
        bulkCategory: hasPermission(session, "products.edit_review"),
        deleteProduct: checkSlugAccess(session, "products", "delete") === true,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "INVALID_REQUEST";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
