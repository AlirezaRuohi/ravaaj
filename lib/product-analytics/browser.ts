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
const CURRENT_PRODUCT_CONTEXT_KEY = "rawag.analytics.current-product.v1";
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

function addCanonicalHostVariants(hosts: Set<string>, value: string) {
  const host = normalizeHost(value);
  if (!host) return;
  hosts.add(host);
  if (host.startsWith("www.")) hosts.add(host.slice(4));
  else hosts.add(`www.${host}`);
}

function internalHosts() {
  const hosts = new Set<string>();
  addCanonicalHostVariants(hosts, window.location.hostname);
  try {
    const expected = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.ravaaj.ir");
    addCanonicalHostVariants(hosts, expected.hostname);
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

// Storage has lifecycle fields that must never cross the ingestion boundary.
function publicAnalyticsContext(value: ProductAnalyticsContext): ProductAnalyticsContext {
  return {
    anonymousId: value.anonymousId,
    sessionId: value.sessionId,
    entryPath: value.entryPath,
    entryAt: value.entryAt,
    referrerHost: value.referrerHost,
    acquisitionChannel: value.acquisitionChannel,
    utmSource: value.utmSource,
    utmMedium: value.utmMedium,
    utmCampaign: value.utmCampaign,
    utmContent: value.utmContent,
    utmTerm: value.utmTerm,
    discoveryPlacement: value.discoveryPlacement,
    discoveryPath: value.discoveryPath,
    placementId: value.placementId,
    discoveryAt: value.discoveryAt,
  };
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
        return publicAnalyticsContext(next);
      }
    }
  } catch {}

  const next = createSession(now, campaign, referrerHost);
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {}
  documentSessionInitialized = true;
  return publicAnalyticsContext(next);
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

type CurrentProductContext = {
  productId: string | null;
  productSlug: string | null;
  sessionId: string;
  discoveryPlacement: DiscoveryPlacement | null;
  discoveryPath: string | null;
  placementId: string | null;
  discoveryAt: string | null;
  expiresAt: number;
};

function rememberCurrentProductContext(
  input: { productId?: string; productSlug?: string },
  context: ProductAnalyticsContext,
) {
  const value: CurrentProductContext = {
    productId: clean(input.productId ?? null, 120),
    productSlug: clean(input.productSlug ?? null, 180),
    sessionId: context.sessionId,
    discoveryPlacement: context.discoveryPlacement ?? null,
    discoveryPath: context.discoveryPath ?? null,
    placementId: context.placementId ?? null,
    discoveryAt: context.discoveryAt ?? null,
    expiresAt: Date.now() + SESSION_IDLE_MS,
  };
  try {
    localStorage.setItem(CURRENT_PRODUCT_CONTEXT_KEY, JSON.stringify(value));
  } catch {}
}

function readCurrentProductContext(
  context: ProductAnalyticsContext,
  productId?: string,
  productSlug?: string,
) {
  if (!productId && !productSlug) return null;
  try {
    const raw = localStorage.getItem(CURRENT_PRODUCT_CONTEXT_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<CurrentProductContext>;
    if (
      typeof value.sessionId !== "string" ||
      value.sessionId !== context.sessionId ||
      typeof value.expiresAt !== "number" ||
      value.expiresAt < Date.now()
    ) {
      localStorage.removeItem(CURRENT_PRODUCT_CONTEXT_KEY);
      return null;
    }
    const idMatches = Boolean(productId && value.productId === productId);
    const slugMatches = Boolean(productSlug && value.productSlug === productSlug);
    if (!idMatches && !slugMatches) return null;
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
  const base = publicAnalyticsContext(input.context ?? ensureAnalyticsSession());
  const discovery =
    input.eventType === "view_product"
      ? consumeDiscovery(input.productId, input.productSlug)
      : null;
  const context: ProductAnalyticsContext =
    input.eventType === "view_product"
      ? discovery
        ? publicAnalyticsContext({ ...base, ...discovery })
        : {
            ...base,
            discoveryPlacement: "direct",
            discoveryPath: pathOnly(window.location.href),
            placementId: null,
            discoveryAt: new Date().toISOString(),
          }
      : base;

  if (input.eventType === "view_product") {
    rememberCurrentProductContext(input, context);
  }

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

export function readProductAnalyticsContext(input?: {
  productId?: string;
  productSlug?: string;
}) {
  const context = ensureAnalyticsSession();
  const currentProduct = readCurrentProductContext(
    context,
    input?.productId,
    input?.productSlug,
  );
  return {
    sessionId: context.sessionId,
    anonymousId: context.anonymousId,
    acquisitionChannel: context.acquisitionChannel,
    discoveryPlacement:
      currentProduct?.discoveryPlacement ??
      (input?.productId || input?.productSlug ? "direct" : null),
  };
}

type PendingProductAnalyticsEvent = {
  event: ProductAnalyticsBrowserEvent;
  attempts: number;
  nextAttemptAt: number;
};

export function productAnalyticsRetryDelayMs(attempts: number) {
  return Math.min(5 * 60 * 1000, 2000 * 2 ** Math.min(Math.max(attempts - 1, 0), 7));
}

function readPendingEvents(): PendingProductAnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(PENDING_EVENTS_KEY);
    const value = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(value)) return [];
    return value
      .map((item): PendingProductAnalyticsEvent | null => {
        if (!item || typeof item !== "object") return null;
        if ("event" in item) {
          const stored = item as Partial<PendingProductAnalyticsEvent>;
          if (!stored.event || typeof stored.event.eventId !== "string") return null;
          return {
            event: stored.event,
            attempts:
              typeof stored.attempts === "number" && Number.isFinite(stored.attempts)
                ? Math.max(0, stored.attempts)
                : 0,
            nextAttemptAt:
              typeof stored.nextAttemptAt === "number" && Number.isFinite(stored.nextAttemptAt)
                ? Math.max(0, stored.nextAttemptAt)
                : 0,
          };
        }
        const legacy = item as ProductAnalyticsBrowserEvent;
        return typeof legacy.eventId === "string"
          ? { event: legacy, attempts: 0, nextAttemptAt: 0 }
          : null;
      })
      .filter((item): item is PendingProductAnalyticsEvent => Boolean(item))
      .slice(-MAX_PENDING_EVENTS);
  } catch {
    return [];
  }
}

function writePendingEvents(events: PendingProductAnalyticsEvent[]) {
  try {
    localStorage.setItem(PENDING_EVENTS_KEY, JSON.stringify(events.slice(-MAX_PENDING_EVENTS)));
  } catch {}
  if (typeof window !== "undefined") window.dispatchEvent(new Event("rawag:product-analytics-queue-change"));
}

export function nextProductAnalyticsRetryDelayMs(now = Date.now()): number | null {
  const pending = readPendingEvents();
  if (!pending.length) return null;
  return Math.max(0, Math.min(...pending.map((item) => item.nextAttemptAt - now)));
}

function queuePendingEvent(event: ProductAnalyticsBrowserEvent) {
  const events = readPendingEvents();
  const existing = events.find((item) => item.event.eventId === event.eventId);
  const attempts = (existing?.attempts ?? 0) + 1;
  const next: PendingProductAnalyticsEvent = {
    event,
    attempts,
    nextAttemptAt: Date.now() + productAnalyticsRetryDelayMs(attempts),
  };
  writePendingEvents([
    ...events.filter((item) => item.event.eventId !== event.eventId),
    next,
  ]);
}

function removePendingEvent(eventId: string) {
  const next = readPendingEvents().filter((item) => item.event.eventId !== eventId);
  writePendingEvents(next);
}

async function deliverProductAnalyticsEvent(event: ProductAnalyticsBrowserEvent) {
  return fetch("/api/analytics/product-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    // Also repair events queued by older clients, preserving their event IDs.
    body: JSON.stringify({ ...event, context: publicAnalyticsContext(event.context) }),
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
  const now = Date.now();
  const events = readPendingEvents()
    .filter((item) => item.nextAttemptAt <= now)
    .slice(0, Math.max(1, Math.min(limit, 20)));
  for (const pending of events) {
    try {
      const response = await deliverProductAnalyticsEvent(pending.event);
      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
        removePendingEvent(pending.event.eventId);
        continue;
      }
      queuePendingEvent(pending.event);
    } catch {
      queuePendingEvent(pending.event);
    }
  }
}
