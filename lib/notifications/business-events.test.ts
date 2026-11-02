import assert from "node:assert/strict";
import test from "node:test";
import { persistContentReviewDecision, reviewEventType } from "@/lib/notifications/business-events";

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
