"use client";

import type {
  DiscoveryPlacement,
  ProductAnalyticsBrowserEvent,
  ProductAnalyticsContext,
  ProductAnalyticsEventType,
} from "./contract";

const ANON_KEY = "rawag.analytics.anonymous.v1";
const SESSION_KEY = "rawag.analytics.session.v1";
const DISCOVERY_KEY = "rawag.analytics.discovery.v2";
const PENDING_EVENTS_KEY = "rawag.analytics.pending-events.v1";
const SESSION_IDLE_MS = 30 * 60 * 1000;
const DISCOVERY_TTL_MS = 10 * 60 * 1000;
const MAX_VALUE = 160;
const MAX_DISCOVERY_ITEMS = 24;
const MAX_PENDING_EVENTS = 40;
let documentSessionInitialized = false;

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

function normalizeHost(value: string) {
  return value.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
}

function internalHosts() {
  const hosts = new Set<string>([normalizeHost(window.location.hostname)]);
  try {
    const expected = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir");
    hosts.add(normalizeHost(expected.hostname));
  } catch {}
  return hosts;
}

function externalReferrerHost() {
  if (!document.referrer) return null;
  try {
    const ref = new URL(document.referrer);
    const host = normalizeHost(ref.hostname);
    return internalHosts().has(host) ? null : host.slice(0, 160);
  } catch {
    return null;
  }
}

function classify(
  referrerHost: string | null,
  utmSource: string | null,
  utmMedium: string | null,
): ProductAnalyticsContext["acquisitionChannel"] {
  if (utmSource || utmMedium) return "campaign";
  if (!referrerHost) return "direct_or_unknown";
  if (/^(google\.|bing\.|search\.yahoo\.|duckduckgo\.)/.test(referrerHost)) return "search";
  if (/^(t\.me|telegram\.me|instagram\.com|linkedin\.com|x\.com|twitter\.com|facebook\.com)/.test(referrerHost)) {
    return "social";
  }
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

function hasCampaign(campaign: ReturnType<typeof readCampaign>) {
  return Boolean(
    campaign.utmSource ||
      campaign.utmMedium ||
      campaign.utmCampaign ||
      campaign.utmContent ||
      campaign.utmTerm,
  );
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

function createSession(now: number, campaign: ReturnType<typeof readCampaign>, referrerHost: string | null): StoredSession {
  return {
    anonymousId: getAnonymousId(),
    sessionId: crypto.randomUUID(),
    entryPath: pathOnly(window.location.href),
    entryAt: new Date().toISOString(),
    referrerHost,
    acquisitionChannel: classify(referrerHost, campaign.utmSource, campaign.utmMedium),
    ...campaign,
    lastActivityAt: now,
  };
}

export function ensureAnalyticsSession(): ProductAnalyticsContext {
  const now = Date.now();
  const campaign = readCampaign();
  const referrerHost = externalReferrerHost();
  const freshExternalEntry = !documentSessionInitialized && (hasCampaign(campaign) || Boolean(referrerHost));

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSession;
      const active =
        typeof parsed.sessionId === "string" &&
        typeof parsed.anonymousId === "string" &&
        typeof parsed.lastActivityAt === "number" &&
        now - parsed.lastActivityAt <= SESSION_IDLE_MS;

      if (active && !freshExternalEntry) {
        const next = { ...parsed, lastActivityAt: now };
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        documentSessionInitialized = true;
        return next;
      }
    }
  } catch {}

  const next = createSession(now, campaign, referrerHost);
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {}
  documentSessionInitialized = true;
  return next;
}

type StoredDiscovery = {
  productId: string | null;
  productSlug: string | null;
  discoveryPlacement: DiscoveryPlacement;
  discoveryPath: string;
  placementId: string | null;
  discoveryAt: string;
  expiresAt: number;
};

function readDiscoveryItems(): StoredDiscovery[] {
  try {
    const raw = localStorage.getItem(DISCOVERY_KEY);
    if (!raw) return [];
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const now = Date.now();
    return value
      .filter((item): item is StoredDiscovery => Boolean(item && typeof item === "object" && Number(item.expiresAt) >= now))
      .slice(-MAX_DISCOVERY_ITEMS);
  } catch {
    return [];
  }
}

function writeDiscoveryItems(items: StoredDiscovery[]) {
  try {
    localStorage.setItem(DISCOVERY_KEY, JSON.stringify(items.slice(-MAX_DISCOVERY_ITEMS)));
  } catch {}
}

export function rememberProductDiscovery(input: {
  productId?: string;
  productSlug?: string;
  placement: DiscoveryPlacement;
  placementId?: string;
}) {
  const value: StoredDiscovery = {
    productId: clean(input.productId ?? null, 120),
    productSlug: clean(input.productSlug ?? null, 180),
    discoveryPlacement: input.placement,
    discoveryPath: pathOnly(window.location.href),
    placementId: clean(input.placementId ?? null, 120),
    discoveryAt: new Date().toISOString(),
    expiresAt: Date.now() + DISCOVERY_TTL_MS,
  };
  const current = readDiscoveryItems().filter((item) => {
    if (value.productId && item.productId === value.productId) return false;
    if (value.productSlug && item.productSlug === value.productSlug) return false;
    return true;
  });
  current.push(value);
  writeDiscoveryItems(current);
}

function consumeDiscovery(productId?: string, productSlug?: string) {
  const items = readDiscoveryItems();
  let index = -1;
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const item = items[i];
    const idMatches = !productId || !item.productId || item.productId === productId;
    const slugMatches = !productSlug || !item.productSlug || item.productSlug === productSlug;
    if (idMatches && slugMatches) {
      index = i;
      break;
    }
  }
  if (index < 0) return null;
  const [value] = items.splice(index, 1);
  writeDiscoveryItems(items);
  return value;
}

export function inferDiscoveryPlacement(pathname: string, search = ""): DiscoveryPlacement {
  if (pathname === "/") return "home";
  if (pathname === "/products") {
    return new URLSearchParams(search).get("q") ? "search" : "products";
  }
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/categories")) return "category";
  if (pathname.startsWith("/makers/")) return "maker";
  if (/^\/products\/[^/]+/.test(pathname)) return "related";
  return "unknown";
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
  const discovery =
    input.eventType === "view_product"
      ? consumeDiscovery(input.productId, input.productSlug)
      : null;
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

function readPendingEvents(): ProductAnalyticsBrowserEvent[] {
  try {
    const raw = localStorage.getItem(PENDING_EVENTS_KEY);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.slice(-MAX_PENDING_EVENTS) : [];
  } catch {
    return [];
  }
}

function writePendingEvents(events: ProductAnalyticsBrowserEvent[]) {
  try {
    localStorage.setItem(PENDING_EVENTS_KEY, JSON.stringify(events.slice(-MAX_PENDING_EVENTS)));
  } catch {}
}

function queuePendingEvent(event: ProductAnalyticsBrowserEvent) {
  const events = readPendingEvents().filter((item) => item.eventId !== event.eventId);
  events.push(event);
  writePendingEvents(events);
}

function removePendingEvent(eventId: string) {
  const next = readPendingEvents().filter((item) => item.eventId !== eventId);
  writePendingEvents(next);
}

async function deliverProductAnalyticsEvent(event: ProductAnalyticsBrowserEvent) {
  return fetch("/api/analytics/product-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify(event),
  });
}

export async function sendProductAnalyticsEvent(event: ProductAnalyticsBrowserEvent) {
  let response: Response;
  try {
    response = await deliverProductAnalyticsEvent(event);
  } catch (error) {
    queuePendingEvent(event);
    throw error;
  }

  if (!response.ok) {
    if (response.status === 429 || response.status >= 500) {
      queuePendingEvent(event);
    } else {
      removePendingEvent(event.eventId);
    }
    throw new Error(`product analytics ingestion failed: ${response.status}`);
  }

  removePendingEvent(event.eventId);
  return response.json() as Promise<{
    ok: boolean;
    status: "accepted" | "duplicate" | "ignored";
    reason?: string;
  }>;
}

export async function flushProductAnalyticsQueue(limit = 10) {
  const events = readPendingEvents().slice(0, Math.max(1, Math.min(limit, 20)));
  for (const event of events) {
    try {
      const response = await deliverProductAnalyticsEvent(event);
      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
        removePendingEvent(event.eventId);
        continue;
      }
      break;
    } catch {
      break;
    }
  }
}
