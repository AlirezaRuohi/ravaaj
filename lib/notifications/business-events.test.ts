import assert from "node:assert/strict";
import test from "node:test";
import { reviewEventType } from "@/lib/notifications/business-events";

test("review event mapping follows real Prisma review statuses", () => {
  assert.equal(reviewEventType("product", "approved"), "content.product.review.approved");
  assert.equal(reviewEventType("need", "published"), "content.need.published");
  assert.equal(reviewEventType("campaign", "needs_edit"), "content.campaign.review.needs_changes");
  assert.equal(reviewEventType("product", "rejected"), "content.product.review.rejected");
  assert.equal(reviewEventType("need", "pending_review"), null);
});
