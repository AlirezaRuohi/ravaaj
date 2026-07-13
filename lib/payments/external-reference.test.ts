import assert from "node:assert/strict";
import test from "node:test";
import { externalPaymentFingerprint, normalizeExternalPaymentReference } from "./external-reference";

test("external references normalize Persian digits and harmless separators", () => {
  assert.equal(normalizeExternalPaymentReference(" ۱۲۳-۴۵ / ۶ "), "123456");
});

test("equivalent external references produce one fingerprint", () => {
  const first = externalPaymentFingerprint({
    method: "manual_card_to_card",
    reference: " ۱۲۳-۴۵۶ ",
    targetKind: "campaign",
    targetId: "cmp-1",
  });
  const second = externalPaymentFingerprint({
    method: "MANUAL_CARD_TO_CARD",
    reference: "123456",
    targetKind: "campaign",
    targetId: "cmp-1",
  });
  assert.equal(first, second);
});

test("the same reference on different targets is not conflated", () => {
  const campaign = externalPaymentFingerprint({
    method: "manual_card_to_card",
    reference: "ABC-123",
    targetKind: "campaign",
    targetId: "cmp-1",
  });
  const need = externalPaymentFingerprint({
    method: "manual_card_to_card",
    reference: "ABC-123",
    targetKind: "need",
    targetId: "need-1",
  });
  assert.notEqual(campaign, need);
});
