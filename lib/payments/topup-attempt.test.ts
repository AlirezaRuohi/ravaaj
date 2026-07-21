import assert from "node:assert/strict";
import test from "node:test";
import { createWalletTopupAttemptToken, verifyWalletTopupAttemptToken } from "./topup-attempt";

test("wallet top-up attempt is signed, amount-bound, user-bound and expiring", () => {
  const now = new Date("2026-07-21T10:00:00.000Z");
  const token = createWalletTopupAttemptToken({ userId: "user-a", amount: 250_000, now, ttlSeconds: 120 });
  const verified = verifyWalletTopupAttemptToken(token, { userId: "user-a", amount: 250_000, now });
  assert.equal(verified?.amount, 250_000);
  assert.equal(verifyWalletTopupAttemptToken(token, { userId: "user-b", amount: 250_000, now }), null);
  assert.equal(verifyWalletTopupAttemptToken(token, { userId: "user-a", amount: 260_000, now }), null);
  assert.equal(verifyWalletTopupAttemptToken(`${token}x`, { userId: "user-a", amount: 250_000, now }), null);
  assert.equal(verifyWalletTopupAttemptToken(token, { userId: "user-a", amount: 250_000, now: new Date("2026-07-21T10:04:00.000Z") }), null);
});
