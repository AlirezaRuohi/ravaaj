import assert from "node:assert/strict";
import test from "node:test";
import { persistContentReviewDecision, reviewEventType } from "@/lib/notifications/business-events";
import { buildNotificationCopy } from "@/lib/notifications/templates";

test("review event mapping follows real Prisma review statuses", () => {
  assert.equal(reviewEventType("product", "approved"), "content.product.review.approved");
  assert.equal(reviewEventType("need", "published"), "content.need.published");
  assert.equal(reviewEventType("campaign", "needs_edit"), "content.campaign.review.needs_changes");
  assert.equal(reviewEventType("product", "rejected"), "content.product.review.rejected");
  assert.equal(reviewEventType("need", "pending_review"), null);
});

test("an explicit repeat correction emits a new event when the product stays needs_edit", async () => {
  let createdEvent: Record<string, unknown> | null = null;
  let deliveryCount = 0;
  let queuedJob = false;
  const tx = {
    notificationEvent: {
      count: async () => 1,
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        createdEvent = { id: "repeat-event", ...data };
        return createdEvent;
      },
    },
    notificationDelivery: {
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
        deliveryCount = data.length;
        return { count: data.length };
      },
    },
    backgroundJob: {
      upsert: async () => {
        queuedJob = true;
        return {};
      },
    },
  } as unknown as Parameters<typeof persistContentReviewDecision>[0];

  const input = {
    kind: "product" as const,
    entityId: "product-1",
    entitySlug: "product-one",
    title: "Product One",
    ownerUserId: "user-1",
    ownerWorkspaceId: null,
    actorAdminId: "admin-1",
    beforeStatus: "needs_edit",
    afterStatus: "needs_edit",
    publicReason: "تصویر دوم محصول ناقص است",
    targetHref: "/me/products/product-one",
  };

  const unchanged = await persistContentReviewDecision(tx, input);
  assert.equal(unchanged, null);

  const repeated = await persistContentReviewDecision(tx, { ...input, force: true });
  assert.equal(repeated?.created, true);
  assert.equal(repeated?.event.eventKey, "content:product:product-1:needs_edit:2");
  assert.equal((repeated?.event.payload as Record<string, unknown>).publicReason, "تصویر دوم محصول ناقص است");
  assert.equal((repeated?.event.payload as Record<string, unknown>).reviewRound, 2);
  assert.ok(createdEvent);
  assert.equal(deliveryCount, 4);
  assert.equal(queuedJob, true);
});


test("a keep-published correction notifies the maker without changing publication status", async () => {
  let createdEvent: Record<string, unknown> | null = null;
  let dispatchQueued = false;
  const tx = {
    // A published product must not enqueue a fresh maker-publication fanout
    // merely because an admin requested a non-blocking correction.
    product: {
      findUnique: async () => {
        throw new Error("maker publication must not be enqueued for a correction request");
      },
    },
    notificationEvent: {
      count: async () => 0,
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        createdEvent = { id: "correction-event", ...data };
        return createdEvent;
      },
    },
    notificationDelivery: {
      createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => ({ count: data.length }),
    },
    backgroundJob: {
      upsert: async () => {
        dispatchQueued = true;
        return {};
      },
    },
  } as unknown as Parameters<typeof persistContentReviewDecision>[0];

  const result = await persistContentReviewDecision(tx, {
    kind: "product",
    entityId: "product-live",
    entitySlug: "product-live",
    title: "TaskFlow",
    ownerUserId: "maker-1",
    actorAdminId: "admin-1",
    beforeStatus: "published",
    afterStatus: "published",
    eventStatus: "needs_edit",
    correctionMode: "keep_published",
    publicReason: "یک غلط تایپی در توضیحات محصول وجود دارد.",
    force: true,
    targetHref: "/me/products/product-live",
  });

  assert.equal(result?.created, true);
  assert.equal(result?.event.type, "content.product.review.needs_changes");
  assert.equal(result?.event.eventKey, "content:product:product-live:needs_edit:1");
  const payload = result?.event.payload as Record<string, unknown>;
  assert.equal(payload.status, "published");
  assert.equal(payload.correctionMode, "keep_published");
  assert.equal(payload.publicReason, "یک غلط تایپی در توضیحات محصول وجود دارد.");
  assert.ok(createdEvent);
  assert.equal(dispatchQueued, true);

  const copy = buildNotificationCopy(result!.event.type, payload, "USER");
  assert.match(copy.body, /همچنان در رواج منتشر است/);
  assert.equal(copy.ctaLabel, "ویرایش محصول");
});
