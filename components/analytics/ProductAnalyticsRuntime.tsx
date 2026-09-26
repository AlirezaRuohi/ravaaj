"use client";

import { useEffect } from "react";
import {
  flushProductAnalyticsQueue,
  inferDiscoveryPlacement,
  rememberProductDiscovery,
} from "@/lib/product-analytics/browser";
import { DISCOVERY_PLACEMENTS, type DiscoveryPlacement } from "@/lib/product-analytics/contract";

function productTarget(anchor: HTMLAnchorElement) {
  try {
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    const match = /^\/products\/([^/?#]+)/.exec(url.pathname);
    if (!match) return null;
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function explicitPlacement(anchor: HTMLAnchorElement): DiscoveryPlacement | null {
  const raw = anchor.dataset.productPlacement;
  return raw && (DISCOVERY_PLACEMENTS as readonly string[]).includes(raw)
    ? (raw as DiscoveryPlacement)
    : null;
}

export default function ProductAnalyticsRuntime() {
  useEffect(() => {
    const captureProductDiscovery = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const productSlug = productTarget(anchor);
      if (!productSlug) return;

      const placement =
        explicitPlacement(anchor) ??
        inferDiscoveryPlacement(window.location.pathname, window.location.search);

      rememberProductDiscovery({
        productId: anchor.dataset.productId || undefined,
        productSlug,
        placement,
        placementId: anchor.dataset.productPlacementId || undefined,
      });
    };

    const flush = () => {
      if (document.visibilityState === "visible") {
        void flushProductAnalyticsQueue();
      }
    };

    document.addEventListener("pointerdown", captureProductDiscovery, true);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    flush();

    return () => {
      document.removeEventListener("pointerdown", captureProductDiscovery, true);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);

  return null;
}
