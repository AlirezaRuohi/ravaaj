"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DiscoveryPlacement } from "@/lib/product-analytics/contract";
import {
  createProductAnalyticsEvent,
  ensureAnalyticsSession,
  rememberProductDiscovery,
  sendProductAnalyticsEvent,
} from "@/lib/product-analytics/browser";

type ProductCardAnalyticsInput = {
  productId?: string;
  productSlug?: string;
  placement: DiscoveryPlacement;
  placementId?: string;
  promotionOrderId?: string;
  enabled?: boolean;
};

export function useProductCardAnalytics(input: ProductCardAnalyticsInput) {
  const [observedNode, setObservedNode] = useState<HTMLElement | null>(null);
  const exposureId = useRef<string | null>(null);
  const enabled = input.enabled !== false && Boolean(input.productId || input.productSlug);
  const impressionSent = useRef(false);

  const currentExposureId = useCallback(() => {
    if (!exposureId.current) exposureId.current = crypto.randomUUID();
    return exposureId.current;
  }, []);

  useEffect(() => {
    const node = observedNode;
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;

    let timer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some(
          (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5,
        );
        if (!visible) {
          if (timer) window.clearTimeout(timer);
          timer = undefined;
          return;
        }
        if (impressionSent.current || timer) return;

        timer = window.setTimeout(() => {
          timer = undefined;
          if (impressionSent.current) return;
          impressionSent.current = true;
          const base = ensureAnalyticsSession();
          const event = createProductAnalyticsEvent({
            eventType: "impression_card_product",
            productId: input.productId,
            productSlug: input.productSlug,
            exposureId: currentExposureId(),
            promotionOrderId: input.promotionOrderId,
            context: {
              ...base,
              discoveryPlacement: input.placement,
              discoveryPath: window.location.pathname,
              placementId: input.placementId ?? null,
              discoveryAt: new Date().toISOString(),
            },
          });
          void sendProductAnalyticsEvent(event).catch(() => {
            // The browser queue keeps the same eventId for retry. Do not emit
            // a second impression for the same rendered exposure.
          });
        }, 1000);
      },
      { threshold: [0, 0.5, 1] },
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [
    observedNode,
    currentExposureId,
    enabled,
    input.placement,
    input.placementId,
    input.productId,
    input.productSlug,
    input.promotionOrderId,
  ]);

  const trackClick = useCallback(() => {
    if (!enabled) return;
    rememberProductDiscovery({
      productId: input.productId,
      productSlug: input.productSlug,
      placement: input.placement,
      placementId: input.placementId,
    });
    const base = ensureAnalyticsSession();
    const event = createProductAnalyticsEvent({
      eventType: "click_card_product",
      productId: input.productId,
      productSlug: input.productSlug,
      exposureId: currentExposureId(),
      promotionOrderId: input.promotionOrderId,
      context: {
        ...base,
        discoveryPlacement: input.placement,
        discoveryPath: window.location.pathname,
        placementId: input.placementId ?? null,
        discoveryAt: new Date().toISOString(),
      },
    });
    void sendProductAnalyticsEvent(event).catch(() => {});
  }, [
    enabled,
    currentExposureId,
    input.placement,
    input.placementId,
    input.productId,
    input.productSlug,
    input.promotionOrderId,
  ]);

  const setAnalyticsNode = useCallback((node: HTMLElement | null) => {
    setObservedNode(node);
  }, []);

  return { setAnalyticsNode, trackClick };
}
