import assert from "node:assert/strict";
import test from "node:test";
import {
  CARD_TRANSFER_WINDOW_MS,
  CARD_TRANSFER_MAX_RECEIPT_BYTES,
  normalizeCardNumber,
  validateCardTransferSettings,
  validReceiptContent,
  cardTransferStatus,
  cardTransferReceiptHash,
  cardTransferAttemptKey,
} from "./card-transfer";

test("card transfer config validates card checksum, Iranian digits and identity", () => {
  assert.equal(normalizeCardNumber("4111 1111 1111 1111"), "4111111111111111");
  assert.equal(normalizeCardNumber("۴۱۱۱-۱۱۱۱-۱۱۱۱-۱۱۱۱"), "4111111111111111");
  for (const value of ["4111111111111112", "0000000000000000", "1234", "411111111111111a"]) {
    assert.equal(normalizeCardNumber(value), null);
  }
  assert.deepEqual(validateCardTransferSettings({
    enabled: true, cardNumber: "۴۱۱۱ ۱۱۱۱ ۱۱۱۱ ۱۱۱۱", cardholderName: "دارنده حساب رواج", bankName: "بانک نمونه",
  }), { enabled: true, cardNumber: "4111111111111111", cardholderName: "دارنده حساب رواج", bankName: "بانک نمونه" });
  assert.equal(validateCardTransferSettings({ enabled: true, cardNumber: "bad", cardholderName: "x", bankName: "y" }), null);
  assert.equal(validateCardTransferSettings({ enabled: true, cardNumber: "4111111111111111", cardholderName: "Sample", bankName: "Bank", extra: true }), null);
});

test("only bounded raster receipts or pdf signature are permitted", () => {
  assert.equal(CARD_TRANSFER_WINDOW_MS, 900000);
  assert.equal(CARD_TRANSFER_MAX_RECEIPT_BYTES, 5242880);
  assert.equal(validReceiptContent(Buffer.from([255, 216, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0])), "image/jpeg");
  assert.equal(validReceiptContent(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])), "image/png");
  assert.equal(validReceiptContent(Buffer.from("%PDF-1.4\nsomething")), "application/pdf");
  assert.equal(validReceiptContent(Buffer.from("<svg><script>alert(1)</script></svg>")), null);
  assert.equal(validReceiptContent(Buffer.alloc(CARD_TRANSFER_MAX_RECEIPT_BYTES + 1)), null);
});

test("receipt deadline and status are server-authoritative", () => {
  const now = new Date("2026-11-03T10:30:00Z");
  assert.equal(cardTransferStatus({ status: "awaiting_receipt", expiresAt: new Date("2026-11-03T10:29:59Z") }, now), "expired");
  assert.equal(cardTransferStatus({ status: "awaiting_receipt", expiresAt: new Date("2026-11-03T10:31:00Z") }, now), "awaiting_receipt");
  assert.equal(cardTransferStatus({ status: "pending_review", expiresAt: new Date("2026-11-03T10:29:59Z") }, now), "pending_review");
  assert.equal(cardTransferStatus({ status: "approved", expiresAt: new Date("2026-11-03T10:29:59Z") }, now), "approved");
});

test("receipt and attempt keys are deterministic without containing private content", () => {
  const secret = Buffer.from("private-receipt");
  assert.equal(cardTransferReceiptHash(secret), cardTransferReceiptHash(secret));
  assert.notEqual(cardTransferReceiptHash(secret), cardTransferReceiptHash(Buffer.from("different")));
  assert.equal(cardTransferAttemptKey("token-one"), cardTransferAttemptKey("token-one"));
  assert.notEqual(cardTransferAttemptKey("token-one"), cardTransferAttemptKey("token-two"));
  assert.equal(cardTransferAttemptKey("token-one").includes("token-one"), false);
});
