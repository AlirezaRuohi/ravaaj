"use client";

import { useEffect } from "react";

type Props = {
  eventType: "PRODUCT_VIEW" | "CAMPAIGN_VIEW" | "NEED_VIEW" | "CREATOR_VIEW";
  entityType: "product" | "campaign" | "need" | "workspace";
  entityId?: string | null;
  entitySlug?: string | null;
  source?: string;
};

export default function AnalyticsTracker({ eventType, entityType, entityId, entitySlug, source = "organic" }: Props) {
  useEffect(() => {
    const key = `ravaj-analytics:${eventType}:${entityId || entitySlug || "unknown"}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {}
    const payload = JSON.stringify({ eventType, entityType, entityId, entitySlug, source });
    void fetch("/api/analytics/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
  }, [entityId, entitySlug, entityType, eventType, source]);
  return null;
}
