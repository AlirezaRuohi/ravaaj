import { ProductAdminClient } from "../_components/ProductAdminClient";
import ProductAnalyticsAdminClient from "./_components/ProductAnalyticsAdminClient";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export default function Page() {
  if (!productAnalyticsAdminEnabled()) {
    return <ProductAdminClient mode="list" />;
  }

  return <ProductAnalyticsAdminClient />;
}
