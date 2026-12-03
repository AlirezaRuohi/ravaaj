import { Suspense } from "react";
import { ProductAdminClient } from "../_components/ProductAdminClient";
import ProductAnalyticsAdminClient from "./_components/ProductAnalyticsAdminClient";
import ProductSubmissionFunnelPanel from "./_components/ProductSubmissionFunnelPanel";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export default function Page() {
  return (
    <>
      <Suspense fallback={null}>
        <ProductSubmissionFunnelPanel />
      </Suspense>
      {productAnalyticsAdminEnabled() ? <ProductAnalyticsAdminClient /> : <ProductAdminClient mode="list" />}
    </>
  );
}
