import assert from "node:assert/strict";
import test from "node:test";
import { productAnalyticsEventSchema } from "./validation";

function validEvent() {
  return {
    eventId: "42d93c4d-cbed-4f04-bb8b-b8070adba602",
    schemaVersion: 1,
    eventType: "view_product",
    productSlug: "demo-product",
    pageViewId: "53c256a7-415b-4897-a744-99cc870e7881",
    occurredAt: new Date().toISOString(),
    context: {
      anonymousId: "d25ff433-0ce5-47d9-8bc4-bd3435c5d3f6",
      sessionId: "f45519d7-16c9-4590-a06d-c710354df249",
      entryPath: "/",
      entryAt: new Date().toISOString(),
      referrerHost: "google.com",
      acquisitionChannel: "search",
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmTerm: null,
      discoveryPlacement: "search",
      discoveryPath: "/search",
      placementId: null,
      discoveryAt: new Date().toISOString(),
    },
  };
}

test("accepts the product analytics v1 contract", () => {
  assert.equal(productAnalyticsEventSchema.safeParse(validEvent()).success, true);
});

test("does not accept a fabricated organic acquisition channel", () => {
  const event = validEvent();
  event.context.acquisitionChannel = "organic";
  assert.equal(productAnalyticsEventSchema.safeParse(event).success, false);
});

test("requires a stable product identifier or slug", () => {
  const event = { ...validEvent(), productSlug: undefined };
  assert.equal(productAnalyticsEventSchema.safeParse(event).success, false);
});

test("rejects arbitrary commercial interaction events from the browser", () => {
  const event = validEvent();
  event.eventType = "added_follow_product";
  assert.equal(productAnalyticsEventSchema.safeParse(event).success, false);
});


test("rejects a forged browser userId because identity is server-derived", () => {
  const event = { ...validEvent(), userId: "forged-user-id" };
  assert.equal(productAnalyticsEventSchema.safeParse(event).success, false);
});

test("requires pageViewId for each visible product page view", () => {
  const missing = { ...validEvent(), pageViewId: undefined };
  assert.equal(productAnalyticsEventSchema.safeParse(missing).success, false);
});
