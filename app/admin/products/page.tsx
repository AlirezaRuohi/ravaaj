import { Suspense } from "react";
import { ProductAdminClient } from "../_components/ProductAdminClient";
import ProductAnalyticsAdminClient from "./_components/ProductAnalyticsAdminClient";
import SearchGapReport from "./_components/SearchGapReport";
import ProductSubmissionFunnelPanel from "./_components/ProductSubmissionFunnelPanel";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export default async function Page() {
  const admin = await getAdminSession();
  const showAnalyticsList = productAnalyticsAdminEnabled() && admin
    && hasPermission(admin, "view.analytics.products") && hasPermission(admin, "products.view");

  return (
    <div className="mx-auto w-full min-w-0 space-y-4">
      {showAnalyticsList ? <ProductAnalyticsAdminClient /> : <ProductAdminClient mode="list" />}
      <Suspense fallback={null}>
        <ProductSubmissionFunnelPanel />
      </Suspense>
      <Suspense fallback={null}><SearchGapReport />
      </Suspense>
    </div>
  );
}
