"use client";

import { useEffect } from "react";
import {
  createProductAnalyticsEvent,
  ensureAnalyticsSession,
  flushProductAnalyticsQueue,
  nextProductAnalyticsRetryDelayMs,
  inferDiscoveryPlacement,
  rememberProductDiscovery,
  sendProductAnalyticsEvent,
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
    // Create acquisition/session context on the first site entry, before any
    // product interaction can happen. This preserves UTM/referrer attribution
    // across routes such as blog -> products -> product detail.
    ensureAnalyticsSession();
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

      const productId = anchor.dataset.productId || undefined;
      const placementId = anchor.dataset.productPlacementId || undefined;
      rememberProductDiscovery({
        productId,
        productSlug,
        placement,
        placementId,
      });

      if (event.button !== 0 && event.button !== 1) return;
      const explicitManagedCard = anchor.closest("[data-product-placement]");
      if (explicitManagedCard) return;

      const base = ensureAnalyticsSession();
      const eventPayload = createProductAnalyticsEvent({
        eventType: "click_card_product",
        productId,
        productSlug,
        context: {
          ...base,
          discoveryPlacement: placement,
          discoveryPath: window.location.pathname,
          placementId: placementId ?? null,
          discoveryAt: new Date().toISOString(),
        },
      });
      void sendProductAnalyticsEvent(eventPayload).catch(() => {});
    };

    let active = true;
    let flushing = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRetry = () => {
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      retryTimer = null;
      if (!active || document.visibilityState !== "visible" || navigator.onLine === false) return;
      const delay = nextProductAnalyticsRetryDelayMs();
      if (delay === null) return;
      retryTimer = window.setTimeout(flush, Math.max(500, delay));
    };
    const flush = () => {
      if (!active || flushing) return;
      if (document.visibilityState !== "visible" || navigator.onLine === false) {
        scheduleRetry();
        return;
      }
      flushing = true;
      void flushProductAnalyticsQueue().finally(() => {
        flushing = false;
        scheduleRetry();
      });
    };

    document.addEventListener("pointerdown", captureProductDiscovery, true);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("rawag:product-analytics-queue-change", scheduleRetry);
    flush();

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      document.removeEventListener("pointerdown", captureProductDiscovery, true);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("rawag:product-analytics-queue-change", scheduleRetry);
    };
  }, []);

  return null;
}
