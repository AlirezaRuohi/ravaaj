import Link from "next/link";
import { notFound } from "next/navigation";
import ProductViewTracker from "@/components/analytics/ProductViewTracker";
import ProductAnalyticsE2EFixtureClient from "./ProductAnalyticsE2EFixtureClient";

export const dynamic = "force-dynamic";

export default function ProductAnalyticsE2EFixturePage() {
  if (process.env.PRODUCT_ANALYTICS_E2E_FIXTURE_ENABLED !== "true") {
    notFound();
  }

  return (
    <>
      <ProductViewTracker productSlug="fixture-detail-product" />
      <Link
        href="/__e2e/product-analytics/prefetch-target"
        prefetch
        data-testid="prefetch-target-link"
        className="sr-only"
      >
        prefetch target
      </Link>
      <ProductAnalyticsE2EFixtureClient />
    </>
  );
}
