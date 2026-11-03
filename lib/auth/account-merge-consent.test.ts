import assert from "node:assert/strict";
import test from "node:test";
import { hasExplicitAccountMergeConsent } from "./account-merge-consent";

test("account merge is denied without explicit consent", () => {
  assert.equal(hasExplicitAccountMergeConsent(undefined, "source-a"), false);
  assert.equal(hasExplicitAccountMergeConsent({ confirmed: false, expectedSourceUserId: "source-a" }, "source-a"), false);
  assert.equal(hasExplicitAccountMergeConsent({ confirmed: true, expectedSourceUserId: null }, "source-a"), false);
  assert.equal(hasExplicitAccountMergeConsent({ confirmed: true, expectedSourceUserId: "source-b" }, "source-a"), false);
});

test("account merge accepts explicit consent bound to the same source account", () => {
  assert.equal(hasExplicitAccountMergeConsent({ confirmed: true, expectedSourceUserId: "source-a" }, "source-a"), true);
});
