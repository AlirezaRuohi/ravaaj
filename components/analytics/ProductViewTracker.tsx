"use client";

import { useEffect, useRef } from "react";
import { createProductAnalyticsEvent, ensureAnalyticsSession, sendProductAnalyticsEvent } from "@/lib/product-analytics/browser";

export default function ProductViewTracker({ productSlug }: { productSlug: string }) {
  const sent = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const send = () => {
      if (cancelled || sent.current || document.visibilityState !== "visible") return;
      sent.current = true;
      const context = ensureAnalyticsSession();
      const event = createProductAnalyticsEvent({
        eventType: "view_product",
        productSlug,
        pageViewId: crypto.randomUUID(),
        context,
      });
      void sendProductAnalyticsEvent(event).catch(() => {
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
