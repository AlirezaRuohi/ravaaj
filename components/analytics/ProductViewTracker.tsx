"use client";

import { useEffect, useRef } from "react";
import { createProductAnalyticsEvent, ensureAnalyticsSession, sendProductAnalyticsEvent } from "@/lib/product-analytics/browser";

export default function ProductViewTracker({ productSlug }: { productSlug: string }) {
  const sent = useRef(false);
  const pendingEvent = useRef<ReturnType<typeof createProductAnalyticsEvent> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const send = () => {
      if (cancelled || sent.current || document.visibilityState !== "visible") return;
      if (!pendingEvent.current) {
        pendingEvent.current = createProductAnalyticsEvent({
          eventType: "view_product",
          productSlug,
          pageViewId: crypto.randomUUID(),
          context: ensureAnalyticsSession(),
        });
      }
      sent.current = true;
      void sendProductAnalyticsEvent(pendingEvent.current)
        .then(() => {
          pendingEvent.current = null;
        })
        .catch(() => {
          sent.current = false;
        });
    };
    if (document.visibilityState === "visible") send();
    document.addEventListener("visibilitychange", send);
    window.addEventListener("pageshow", send);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", send);
      window.removeEventListener("pageshow", send);
    };
  }, [productSlug]);

  return null;
}
