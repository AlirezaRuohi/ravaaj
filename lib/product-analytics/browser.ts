"use client";

import type { DiscoveryPlacement, ProductAnalyticsBrowserEvent, ProductAnalyticsContext, ProductAnalyticsEventType } from "./contract";

const ANON_KEY = "rawag.analytics.anonymous.v1";
const SESSION_KEY = "rawag.analytics.session.v1";
const DISCOVERY_KEY = "rawag.analytics.discovery.v1";
const SESSION_IDLE_MS = 30 * 60 * 1000;
const MAX_VALUE = 160;

function clean(value: string | null, max = MAX_VALUE) {
  return value ? value.trim().slice(0, max) || null : null;
}

function pathOnly(value: string) {
  try {
    const url = new URL(value, window.location.origin);
    return url.pathname.slice(0, 300);
  } catch {
    return "/";
  }
}

function externalReferrerHost() {
  if (!document.referrer) return null;
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === window.location.origin) return null;
    return ref.hostname.toLowerCase().replace(/^www\./, "").slice(0, 160);
  } catch {
    return null;
  }
}

function classify(referrerHost: string | null, utmSource: string | null, utmMedium: string | null): ProductAnalyticsContext["acquisitionChannel"] {
  if (utmSource || utmMedium) return "campaign";
  if (!referrerHost) return "direct_or_unknown";
  if (/^(google\.|bing\.|search\.yahoo\.|duckduckgo\.)/.test(referrerHost)) return "search";
  if (/^(t\.me|telegram\.me|instagram\.com|linkedin\.com|x\.com|twitter\.com|facebook\.com)/.test(referrerHost)) return "social";
  return "referral";
}

function readCampaign() {
  const params = new URLSearchParams(window.location.search);
  return {
    utmSource: clean(params.get("utm_source")),
    utmMedium: clean(params.get("utm_medium")),
    utmCampaign: clean(params.get("utm_campaign")),
    utmContent: clean(params.get("utm_content")),
    utmTerm: clean(params.get("utm_term")),
  };
}

function getAnonymousId() {
  try {
    const current = localStorage.getItem(ANON_KEY);
    if (current) return current;
    const next = crypto.randomUUID();
    localStorage.setItem(ANON_KEY, next);
    return next;
  } catch {
    return crypto.randomUUID();
  }
}

type StoredSession = ProductAnalyticsContext & { lastActivityAt: number };

export function ensureAnalyticsSession(): ProductAnalyticsContext {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSession;
      if (parsed.sessionId && now - parsed.lastActivityAt <= SESSION_IDLE_MS) {
        const next = { ...parsed, lastActivityAt: now };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        return next;
      }
    }
  } catch {}

  const campaign = readCampaign();
  const referrerHost = externalReferrerHost();
  const next: StoredSession = {
    anonymousId: getAnonymousId(),
    sessionId: crypto.randomUUID(),
    entryPath: pathOnly(window.location.href),
    entryAt: new Date().toISOString(),
    referrerHost,
    acquisitionChannel: classify(referrerHost, campaign.utmSource, campaign.utmMedium),
    ...campaign,
    lastActivityAt: now,
  };
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function rememberProductDiscovery(input: {
  productId?: string;
  productSlug?: string;
  placement: DiscoveryPlacement;
  placementId?: string;
}) {
  const value = {
    productId: clean(input.productId ?? null, 120),
    productSlug: clean(input.productSlug ?? null, 180),
    discoveryPlacement: input.placement,
    discoveryPath: pathOnly(window.location.href),
    placementId: clean(input.placementId ?? null, 120),
    discoveryAt: new Date().toISOString(),
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  try { sessionStorage.setItem(DISCOVERY_KEY, JSON.stringify(value)); } catch {}
}

function consumeDiscovery(productId?: string, productSlug?: string) {
  try {
    const raw = sessionStorage.getItem(DISCOVERY_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as {
      productId?: string | null; productSlug?: string | null; expiresAt: number;
      discoveryPlacement: DiscoveryPlacement; discoveryPath: string; placementId?: string | null; discoveryAt: string;
    };
    const matches = (!productId || !value.productId || value.productId === productId) &&
      (!productSlug || !value.productSlug || value.productSlug === productSlug);
    if (!matches || value.expiresAt < Date.now()) {
      sessionStorage.removeItem(DISCOVERY_KEY);
      return null;
    }
    sessionStorage.removeItem(DISCOVERY_KEY);
    return value;
  } catch {
    return null;
  }
}

export function createProductAnalyticsEvent(input: {
  eventType: ProductAnalyticsEventType;
  productId?: string;
  productSlug?: string;
  pageViewId?: string;
  exposureId?: string;
  targetKind?: ProductAnalyticsBrowserEvent["targetKind"];
  promotionOrderId?: string;
  context?: ProductAnalyticsContext;
}): ProductAnalyticsBrowserEvent {
  const base = input.context ?? ensureAnalyticsSession();
  const discovery = input.eventType === "view_product" ? consumeDiscovery(input.productId, input.productSlug) : null;
  const context = discovery ? { ...base, ...discovery } : base;
  return {
    eventId: crypto.randomUUID(),
    schemaVersion: 1,
    eventType: input.eventType,
    productId: input.productId,
    productSlug: input.productSlug,
    pageViewId: input.pageViewId,
    exposureId: input.exposureId,
    targetKind: input.targetKind,
    promotionOrderId: input.promotionOrderId,
    occurredAt: new Date().toISOString(),
    context,
  };
}

export function readProductAnalyticsContext() {
  const context = ensureAnalyticsSession();
  return {
    sessionId: context.sessionId,
    anonymousId: context.anonymousId,
    acquisitionChannel: context.acquisitionChannel,
    discoveryPlacement: context.discoveryPlacement ?? null,
  };
}

export async function sendProductAnalyticsEvent(event: ProductAnalyticsBrowserEvent) {
  const body = JSON.stringify(event);
  const response = await fetch("/api/analytics/product-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body,
  });
  if (!response.ok) throw new Error("product analytics ingestion failed");
  return response.json() as Promise<{ ok: boolean; status: "accepted" | "duplicate" | "ignored" }>;
}
