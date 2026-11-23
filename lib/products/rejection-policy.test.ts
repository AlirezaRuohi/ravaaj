import assert from "node:assert/strict";
import test from "node:test";
import { isOwnerProductLocked, normalizeProductRejectionReason } from "./rejection-policy";

test("rejected products are immutable to owners but may remain visible for deletion", () => {
  assert.equal(isOwnerProductLocked("rejected"), true);
  assert.equal(isOwnerProductLocked("needs_edit"), false);
  assert.equal(isOwnerProductLocked("pending_review"), false);
  assert.equal(isOwnerProductLocked("published"), false);
  assert.equal(isOwnerProductLocked("removed"), false);
});

test("rejection requires an understandable, bounded, nonempty public reason", () => {
  assert.equal(normalizeProductRejectionReason(undefined), null);
  assert.equal(normalizeProductRejectionReason("کوتاه"), null);
  assert.equal(normalizeProductRejectionReason("  محتوای محصول به اندازه کافی قابل راستی‌آزمایی نیست.  "),
    "محتوای محصول به اندازه کافی قابل راستی‌آزمایی نیست.");
  assert.equal(normalizeProductRejectionReason("x".repeat(1001)), null);
});
