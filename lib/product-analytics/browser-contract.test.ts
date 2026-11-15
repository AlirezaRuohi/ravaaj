import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createProductAnalyticsEvent, ensureAnalyticsSession, flushProductAnalyticsQueue, rememberProductDiscovery, sendProductAnalyticsEvent } from "./browser";
import { productAnalyticsEventSchema } from "./validation";
import type { ProductAnalyticsContext } from "./contract";

const originals = new Map<string, PropertyDescriptor | undefined>();
const records = new Map<string, string>();
const bodies: unknown[] = [];
function install(key: string, value: unknown) {
  originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
before(() => {
  install("localStorage", { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => records.set(key, value), removeItem: (key: string) => records.delete(key) });
  install("window", { location: new URL("https://ravaaj.ir/products/demo"), dispatchEvent: () => true });
  install("document", { referrer: "" });
  install("fetch", async (_url: unknown, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return Response.json({ ok: true, status: "accepted" }); });
});
after(() => { for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } });

function view(context?: ProductAnalyticsContext) {
  return createProductAnalyticsEvent({ eventType: "view_product", productSlug: "demo", pageViewId: crypto.randomUUID(), context });
}

test("fresh and reused browser sessions satisfy the real strict ingestion schema", () => {
  records.clear();
  const fresh = view();
  assert.equal(productAnalyticsEventSchema.safeParse(fresh).success, true);
  const stored = JSON.parse(records.get("rawag.analytics.session.v1")!);
  assert.equal(typeof stored.lastActivityAt, "number");
  stored.privateField = "must stay local";
  records.set("rawag.analytics.session.v1", JSON.stringify(stored));
  const reused = view();
  assert.equal(reused.context.sessionId, fresh.context.sessionId);
  assert.equal(productAnalyticsEventSchema.safeParse(reused).success, true);
  assert.equal("lastActivityAt" in ensureAnalyticsSession(), false);
  assert.equal("privateField" in reused.context, false);
});

test("discovery attribution retains public fields and excludes storage identity/expiry fields", () => {
  records.clear();
  rememberProductDiscovery({ productId: "p1", productSlug: "demo", placement: "products", placementId: "card" });
  const event = view();
  assert.equal(productAnalyticsEventSchema.safeParse(event).success, true);
  assert.equal(event.context.discoveryPlacement, "products");
  assert.equal(event.context.placementId, "card");
  assert.equal("expiresAt" in event.context, false);
  assert.equal("productSlug" in event.context, false);
  assert.equal("productId" in event.context, false);
});

test("delivery repairs legacy queued contexts without changing event IDs or attribution", async () => {
  records.clear(); bodies.length = 0;
  const event = view();
  const legacy = { ...event, context: { ...event.context, lastActivityAt: Date.now(), expiresAt: Date.now(), productId: "p1" } };
  records.set("rawag.analytics.pending-events.v1", JSON.stringify([{ event: legacy, attempts: 1, nextAttemptAt: 0 }]));
  await flushProductAnalyticsQueue();
  assert.equal(productAnalyticsEventSchema.safeParse(bodies[0]).success, true);
  assert.equal((bodies[0] as typeof event).eventId, event.eventId);
  assert.equal(JSON.parse(records.get("rawag.analytics.pending-events.v1")!).length, 0);
  await sendProductAnalyticsEvent(legacy);
  assert.equal(productAnalyticsEventSchema.safeParse(bodies[1]).success, true);
  assert.equal(productAnalyticsEventSchema.safeParse(legacy).success, false, "server must still reject unknown fields");
});
