import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default function ProductAnalyticsEntryFixturePage() {
  if (process.env.PRODUCT_ANALYTICS_E2E_FIXTURE_ENABLED !== "true") {
    notFound();
  }

  return (
    <main>
      <h1>Analytics entry fixture</h1>
      <Link
        href="/__e2e/product-analytics/prefetch-target"
        prefetch={false}
        data-testid="entry-to-product"
      >
        Go to product
      </Link>
    </main>
  );
}
