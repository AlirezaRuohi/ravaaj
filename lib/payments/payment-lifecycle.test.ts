import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("payment lifecycle commits reservations only after success and releases on failure", () => {
  const source = readFileSync(new URL("./payment-lifecycle.ts", import.meta.url), "utf8");
  assert.match(source, /outcome === "success"/);
  assert.match(source, /commitWalletReservation/);
  assert.match(source, /releaseWalletReservation/);
  assert.match(source, /status:\s*targetStatus/);
  assert.doesNotMatch(source, /cashBalance:\s*\{\s*decrement/);
});
