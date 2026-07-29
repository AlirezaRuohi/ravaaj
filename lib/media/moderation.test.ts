import assert from "node:assert/strict";
import test from "node:test";
import { mediaModerationTransition } from "./moderation";

test("sensitive private media never becomes public when approved", () => {
  const next = mediaModerationTransition({
    action: "approve",
    storageAccess: "private",
    now: new Date("2026-07-29T00:00:00Z"),
  });
  assert.equal(next.reviewStatus, "approved");
  assert.equal(next.publicVisibility, "private");
});

test("rejection requires a reason and hides the asset", () => {
  assert.throws(
    () => mediaModerationTransition({ action: "reject", storageAccess: "public" }),
    /rejection_reason_required/,
  );
  const next = mediaModerationTransition({
    action: "reject",
    storageAccess: "public",
    reason: "محتوای نامرتبط",
  });
  assert.equal(next.publicVisibility, "hidden");
  assert.equal(next.rejectionReason, "محتوای نامرتبط");
});
