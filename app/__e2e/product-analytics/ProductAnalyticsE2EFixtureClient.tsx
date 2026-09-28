"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProductCardAnalytics } from "@/lib/hooks/useProductCardAnalytics";
import {
  createProductAnalyticsEvent,
  ensureAnalyticsSession,
  sendProductAnalyticsEvent,
} from "@/lib/product-analytics/browser";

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

function emitShareEvent(
  eventType:
    | "intent_share_product"
    | "success_copy_share_product"
    | "success_native_share_product",
) {
  const event = createProductAnalyticsEvent({
    eventType,
    productSlug: "fixture-share-product",
    targetKind: "share",
    context: ensureAnalyticsSession(),
  });
  void sendProductAnalyticsEvent(event).catch(() => {});
}

export default function ProductAnalyticsE2EFixtureClient() {
  const router = useRouter();

  const copyShare = async () => {
    emitShareEvent("intent_share_product");
    try {
      await navigator.clipboard.writeText("https://rawag.ir/products/fixture-share-product");
      emitShareEvent("success_copy_share_product");
    } catch {
      // Failure is intentionally represented by absence of a success event.
    }
  };

  const nativeShare = async () => {
    emitShareEvent("intent_share_product");
    const share = (navigator as Navigator & {
      share?: (data: { title?: string; url?: string }) => Promise<void>;
    }).share;
    if (!share) return;
    try {
      await share({
        title: "Fixture share",
        url: "https://rawag.ir/products/fixture-share-product",
      });
      emitShareEvent("success_native_share_product");
    } catch {
      // Cancellation/failure must not emit success.
    }
  };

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
        <div className="flex gap-2">
          <button
            type="button"
            data-testid="share-copy"
            onClick={() => void copyShare()}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2"
          >
            copy share
          </button>
          <button
            type="button"
            data-testid="share-native"
            onClick={() => void nativeShare()}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2"
          >
            native share
          </button>
        </div>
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
