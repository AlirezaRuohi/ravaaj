"use client";

import { useEffect } from "react";

type Props = {
  eventType: "PRODUCT_VIEW" | "CAMPAIGN_VIEW" | "NEED_VIEW" | "CREATOR_VIEW";
  entityType: "product" | "campaign" | "need" | "workspace";
  entityId?: string | null;
  entitySlug?: string | null;
  source?: string;
};

export default function AnalyticsTracker({ eventType, entityType, entityId, entitySlug, source }: Props) {
  useEffect(() => {
    const key = `ravaj-analytics:${eventType}:${entityId || entitySlug || "unknown"}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
    } catch {}
    const payload = JSON.stringify({ eventType, entityType, entityId, entitySlug, source });
    void fetch("/api/analytics/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true })
      .then((response) => {
        if (!response.ok) return;
        try { window.sessionStorage.setItem(key, "1"); } catch {}
      })
      .catch(() => {});
  }, [entityId, entitySlug, entityType, eventType, source]);
  return null;
}
