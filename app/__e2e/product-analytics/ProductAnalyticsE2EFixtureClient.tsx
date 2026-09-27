"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";

function TrackedCard({
  slug,
  label,
  placementId,
}: {
  slug: string;
  label: string;
  placementId: string;
}) {
  const { setAnalyticsNode, trackClick } = useProductCardAnalytics({
    productSlug: slug,
    placement: "products",
    placementId,
  });

  return (
    <a
      ref={setAnalyticsNode}
      href={`/products/${slug}`}
      data-testid={placementId}
      data-product-placement="products"
      data-product-placement-id={placementId}
      onClick={(event) => {
        event.preventDefault();
        trackClick();
      }}
      className="block rounded-2xl border border-slate-200 bg-white p-4"
    >
      {label}
    </a>
  );
}

export default function ProductAnalyticsE2EFixtureClient() {
  const router = useRouter();

  useEffect(() => {
    router.prefetch("/__e2e/product-analytics/prefetch-target");
  }, [router]);

  return (
    <main className="min-h-[2200px] bg-slate-50 p-4">
      <section className="mx-auto max-w-xl space-y-4">
        <TrackedCard
          slug="fixture-visible-product"
          label="کارت قابل مشاهده"
          placementId="fixture-visible-card"
        />
        <div className="h-[1200px]" aria-hidden="true" />
        <TrackedCard
          slug="fixture-below-product"
          label="کارت پایین صفحه"
          placementId="fixture-below-card"
        />
      </section>
    </main>
  );
}
