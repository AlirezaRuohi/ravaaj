import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { planProductPurge, planUserPurge } from "../admin/deletion-archive-purge-plan.ts";

const productCounts = {
  campaigns: 0, discussions: 1, promotionOrders: 0, reactions: 3,
  entityInteractions: 0, analyticsEvents: 2, interactionEvents: 1,
  analyticsDaily: 1, growthFeedbackForms: 0, performanceAlertRules: 0,
  specialOffers: 0,
};

function productDb(overrides = {}) {
  const counts = { ...productCounts, ...(overrides.counts || {}) };
  return {
    product: { findUnique: async () => ({ status: "removed", _count: counts }) },
    discussion: { findMany: async () => [{ id: "discussion-one" }] },
    discussionReport: { count: async () => overrides.reports ?? 0 },
    discussionReply: { count: async () => overrides.replies ?? 1 },
    growthFeedbackResponse: { count: async () => overrides.feedbackResponses ?? 0 },
    adminRecord: { count: async () => overrides.archivedReplies ?? 0 },
  };
}

test("archived product with reactions, analytics and an unreported discussion is purgeable", async () => {
  const result = await planProductPurge(productDb(), "archived-product");
  assert.deepEqual(result.blockers, []);
  for (const code of ["reactions", "analyticsEvents", "interactionEvents", "analyticsDaily", "discussions", "discussionReplies"]) {
    assert.ok(result.automatic.some((entry) => entry.code === code), code);
  }
});

test("product purge protects paid promotions, reported discussions and submitted feedback", async () => {
  const order = await planProductPurge(productDb({ counts: { promotionOrders: 1 } }), "product");
  assert.ok(order.blockers.some((entry) => entry.code === "promotionOrders"));
  const report = await planProductPurge(productDb({ reports: 1 }), "product");
  assert.ok(report.blockers.some((entry) => entry.code === "discussionReports"));
  const independentArchive = await planProductPurge(productDb({ archivedReplies: 1 }), "product");
  assert.ok(independentArchive.blockers.some((entry) => entry.code === "archivedReplies"));
  const feedback = await planProductPurge(productDb({ counts: { growthFeedbackForms: 1 }, feedbackResponses: 1 }), "product");
  assert.ok(feedback.blockers.some((entry) => entry.code === "feedbackResponses"));
});

const deletedUserCounts = {
  products: 0, payments: 0, notificationEventsOwned: 1,
  createdWorkspaces: 1, workspaceMemberships: 1,
  notifications: 1, followedWorkspaces: 2,
};

const emptyPersonalWorkspace = {
  id: "ws_personal_user-one",
  type: "personal",
  billingProfile: null,
  organization: null,
  creatorProfile: null,
  _count: {
    members: 1, invites: 0, collaborationInvites: 0, collaborationDeliveryAttempts: 0,
    teamMembers: 0, products: 0, needs: 0, campaigns: 0,
    payoutAccounts: 0, subscriptions: 0, promotionOrders: 0, analyticsEvents: 0,
    mediaAssets: 0, billedPayments: 0, b2bPurchases: 0, followers: 0,
    plusGiftGrants: 0, growthFeedbackForms: 0, performanceAlertRules: 0,
    productSpecialOffers: 0, slugAliases: 0, discussions: 0,
  },
};

function userDb(overrides = {}) {
  const workspace = overrides.workspace === undefined ? emptyPersonalWorkspace : overrides.workspace;
  return {
    user: { findUnique: async () => ({
      status: "removed", adminAccount: null, creator: null, mergedInto: null,
      walletAccount: { cashBalance: 0, bonusBalance: 0, reservedCash: 0, reservedBonus: 0 },
      _count: { ...deletedUserCounts, ...(overrides.counts || {}) },
    }) },
    workspace: { findMany: async () => workspace ? [workspace] : [] },
    workspaceMember: { findMany: async () => overrides.memberships ?? [{ workspaceId: "ws_personal_user-one", role: "owner" }] },
  };
}

test("archived account with only a personal workspace, its own membership and notification events is purgeable", async () => {
  const result = await planUserPurge(userDb(), "user-one");
  assert.deepEqual(result.blockers, []);
  for (const code of ["createdWorkspaces", "workspaceMemberships", "notificationEventsOwned"]) {
    assert.ok(result.automatic.some((entry) => entry.code === code), code);
  }
});

test("account purge protects payments, external workspace members and real workspace content", async () => {
  const payments = await planUserPurge(userDb({ counts: { payments: 1 } }), "user-one");
  assert.ok(payments.blockers.some((entry) => entry.code === "payments"));
  const external = await planUserPurge(userDb({
    memberships: [
      { workspaceId: "ws_personal_user-one", role: "owner" },
      { workspaceId: "another-workspace", role: "content" },
    ],
  }), "user-one");
  assert.ok(external.blockers.some((entry) => entry.code === "otherWorkspaces"));
  const workspace = await planUserPurge(userDb({
    workspace: {
      ...emptyPersonalWorkspace,
      _count: { ...emptyPersonalWorkspace._count, products: 1 },
    },
  }), "user-one");
  assert.ok(workspace.blockers.some((entry) => entry.code === "workspace_products"));
});

test("archive purge uses one atomic transaction and never removes third-party or financial records as cleanup", () => {
  const source = readFileSync("lib/admin/deletion-archive.ts", "utf8");
  assert.match(source, /planUserPurge\(tx, id\)/);
  assert.match(source, /planProductPurge\(tx, id\)/);
  assert.match(source, /Prisma\.TransactionIsolationLevel\.Serializable/);
  assert.match(source, /deliveries: \{ every: \{ userId: id, adminId: null \} \}/);
  assert.match(source, /await tx\.workspace\.deleteMany/);
  assert.match(source, /await tx\.product\.delete/);
  assert.doesNotMatch(source, /tx\.payment\.delete|tx\.promotionOrder\.delete|tx\.discussionReport\.delete/);
});

