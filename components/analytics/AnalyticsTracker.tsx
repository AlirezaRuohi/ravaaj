"use client";

import { useEffect, useRef } from "react";

type Props = {
  eventType: "PRODUCT_VIEW" | "CAMPAIGN_VIEW" | "NEED_VIEW" | "CREATOR_VIEW";
  entityType: "product" | "campaign" | "need" | "workspace";
  entityId?: string | null;
  entitySlug?: string | null;
  source?: string;
};

const VIEW_WINDOW_MS = 5 * 60 * 1000;
const SESSION_ID_KEY = "rawag:analytics:view-session";

function viewSessionKey() {
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_ID_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export default function AnalyticsTracker({ eventType, entityType, entityId, entitySlug, source }: Props) {
  const inFlight = useRef<string | null>(null);

  useEffect(() => {
    const key = `ravaj-analytics:${eventType}:${entityId || entitySlug || "unknown"}`;
    try {
      if (Number(window.sessionStorage.getItem(key)) > Date.now()) return;
    } catch {}
    if (inFlight.current === key) return;
    inFlight.current = key;

    const payload = JSON.stringify({
      eventType,
      entityType,
      entityId,
      entitySlug,
      source,
      sessionKey: viewSessionKey(),
    });

    void fetch("/api/analytics/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      credentials: "same-origin",
      keepalive: true,
    }).then(async (response) => {
      if (!response.ok) return;
      const result = await response.json().catch(() => null) as { ok?: boolean } | null;
      if (result?.ok !== true) return;
      try {
        window.sessionStorage.setItem(key, String(Date.now() + VIEW_WINDOW_MS));
      } catch {}
    }).catch(() => {}).finally(() => {
      if (inFlight.current === key) inFlight.current = null;
    });
  }, [entityId, entitySlug, entityType, eventType, source]);

  return null;
}
