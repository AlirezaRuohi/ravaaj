import assert from "node:assert/strict";
import test from "node:test";
import { WorkspaceMemberRole } from "@prisma/client";
import {
  assertRevenueFinanceRole,
  revenueEntitlementAllowlist,
  revenueRoleSummary,
  resolveRevenueSubscriptionUiState,
} from "./revenue-center";

test("Revenue Center exposes only the documented entitlement allowlist", () => {
  assert.deepEqual(
    revenueEntitlementAllowlist({
      basic_analytics: true,
      advanced_analytics: true,
      internal_experiment: true,
      priority_support: false,
    }),
    ["basic_analytics", "advanced_analytics"],
  );
});

test("Revenue Center role summary keeps content and finance capabilities independent", () => {
  assert.deepEqual(revenueRoleSummary(WorkspaceMemberRole.content), {
    role: WorkspaceMemberRole.content,
    canManageContent: true,
    canManageFinance: false,
  });
  assert.deepEqual(revenueRoleSummary(WorkspaceMemberRole.finance), {
    role: WorkspaceMemberRole.finance,
    canManageContent: false,
    canManageFinance: true,
  });

  assert.throws(
    () => assertRevenueFinanceRole(WorkspaceMemberRole.content),
    (error: unknown) => Boolean(
      error
      && typeof error === "object"
      && "code" in error
      && error.code === "WORKSPACE_FINANCE_FORBIDDEN",
    ),
  );
  assert.doesNotThrow(() => assertRevenueFinanceRole(WorkspaceMemberRole.finance));
});

test("Revenue Center classifies real subscription states without URL assumptions", () => {
  assert.equal(resolveRevenueSubscriptionUiState({
    current: null,
    upcoming: null,
    lastEnded: null,
    giftReviewCount: 0,
  }), "free");
  assert.equal(resolveRevenueSubscriptionUiState({
    current: { accessSource: "paid" },
    upcoming: {},
    lastEnded: {},
    giftReviewCount: 0,
  }), "active_plus");
  assert.equal(resolveRevenueSubscriptionUiState({
    current: { accessSource: "gift" },
    upcoming: null,
    lastEnded: null,
    giftReviewCount: 0,
  }), "active_gift");
  assert.equal(resolveRevenueSubscriptionUiState({
    current: null,
    upcoming: {},
    lastEnded: null,
    giftReviewCount: 0,
  }), "future_period");
  assert.equal(resolveRevenueSubscriptionUiState({
    current: null,
    upcoming: null,
    lastEnded: {},
    giftReviewCount: 1,
  }), "gift_review");
  assert.equal(resolveRevenueSubscriptionUiState({
    current: null,
    upcoming: null,
    lastEnded: {},
    giftReviewCount: 0,
  }), "expired");
});
