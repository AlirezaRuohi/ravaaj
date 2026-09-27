import { notFound } from "next/navigation";
import ProductViewTracker from "@/components/analytics/ProductViewTracker";

export const dynamic = "force-dynamic";

export default function ProductAnalyticsPrefetchTargetPage() {
  if (process.env.PRODUCT_ANALYTICS_E2E_FIXTURE_ENABLED !== "true") {
    notFound();
  }

  return (
    <main>
      <ProductViewTracker productSlug="fixture-prefetch-product" />
      <h1>Product analytics prefetch target</h1>
    </main>
  );
}
