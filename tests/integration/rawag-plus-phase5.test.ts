import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  BillingCycle,
  SubscriptionStatus,
  WorkspaceMemberRole,
  WorkspaceType,
} from "@prisma/client";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const campaignKey = `phase5-${suffix}`;
const campaignStart = "2026-09-01T00:00:00.000Z";
const campaignEnd = "2026-12-01T00:00:00.000Z";
const qualifiedAt = new Date("2026-09-30T12:00:00.000Z");

const userIds = {
  concurrentGift: `plus-gift-concurrent-${suffix}`,
  paidConflict: `plus-gift-paid-${suffix}`,
  downgradeOwner: `plus-downgrade-owner-${suffix}`,
  downgradeAdmin: `plus-downgrade-admin-${suffix}`,
  downgradeContent: `plus-downgrade-content-${suffix}`,
};
const allUserIds = Object.values(userIds);
const downgradeWorkspaceId = `plus-downgrade-ws-${suffix}`;
const downgradeWorkspaceSlug = `plus-downgrade-${suffix}`.replace(/[^a-z0-9-]/g, "-").slice(0, 48);

let prisma: typeof import("@/lib/db/prisma").prisma;
let freePlanId = "";
let plusPlanId = "";

const previousEnv = {
  RAWAG_PLUS_GIFT_ENABLED: process.env.RAWAG_PLUS_GIFT_ENABLED,
  RAWAG_PLUS_GIFT_CAMPAIGN_KEY: process.env.RAWAG_PLUS_GIFT_CAMPAIGN_KEY,
  RAWAG_PLUS_GIFT_CAMPAIGN_START: process.env.RAWAG_PLUS_GIFT_CAMPAIGN_START,
  RAWAG_PLUS_GIFT_CAMPAIGN_END: process.env.RAWAG_PLUS_GIFT_CAMPAIGN_END,
  RAWAG_PLUS_GIFT_DAYS: process.env.RAWAG_PLUS_GIFT_DAYS,
};

function restoreEnv(name: keyof typeof previousEnv) {
  const value = previousEnv[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));

  process.env.RAWAG_PLUS_GIFT_ENABLED = "true";
  process.env.RAWAG_PLUS_GIFT_CAMPAIGN_KEY = campaignKey;
  process.env.RAWAG_PLUS_GIFT_CAMPAIGN_START = campaignStart;
  process.env.RAWAG_PLUS_GIFT_CAMPAIGN_END = campaignEnd;
  process.env.RAWAG_PLUS_GIFT_DAYS = "30";

  const freePlan = await prisma.plan.upsert({
    where: { key: "free" },
    create: {
      key: "free",
      name: "رایگان",
      monthlyPrice: 0,
      yearlyPrice: 0,
      active: true,
      entitlements: {},
      sortOrder: 0,
    },
    update: {},
  });
  const plusPlan = await prisma.plan.upsert({
    where: { key: "pro" },
    create: {
      key: "pro",
      name: "رواج پلاس",
      monthlyPrice: 100_000,
      yearlyPrice: 0,
      active: true,
      entitlements: {},
      sortOrder: 10,
    },
    update: {},
  });
  freePlanId = freePlan.id;
  plusPlanId = plusPlan.id;
});

after(async () => {
  for (const key of Object.keys(previousEnv) as Array<keyof typeof previousEnv>) restoreEnv(key);
  if (!enabled || !prisma) return;

  const workspaces = await prisma.workspace.findMany({
    where: {
      OR: [
        { id: downgradeWorkspaceId },
        { createdByUserId: { in: allUserIds } },
      ],
    },
    select: { id: true },
  });
  const workspaceIds = workspaces.map((row) => row.id);

  if (workspaceIds.length) {
    await prisma.subscriptionPayment.deleteMany({
      where: { subscription: { workspaceId: { in: workspaceIds } } },
    });
    await prisma.subscription.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
  }
  await prisma.plusGiftGrant.deleteMany({
    where: { canonicalUserId: { in: allUserIds } },
  });
  if (workspaceIds.length) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  await prisma.user.deleteMany({ where: { id: { in: allUserIds } } });
  await prisma.$disconnect();
});

test("concurrent signup gift retries remain idempotent", { skip: !enabled }, async () => {
  await prisma.user.create({
    data: {
      id: userIds.concurrentGift,
      name: "Concurrent gift",
      email: `concurrent-${suffix}@example.test`,
      emailVerifiedAt: qualifiedAt,
      createdAt: qualifiedAt,
      status: "active",
    },
  });

  const { grantEligibleSignupPlusGift } = await import("@/lib/revenue/plus-gift");
  const results = await Promise.all(
    Array.from({ length: 4 }, () => grantEligibleSignupPlusGift(userIds.concurrentGift)),
  );

  assert.equal(results.filter((result) => result.status === "granted").length, 1);
  assert.equal(
    results.every((result) => result.status === "granted" || result.status === "already_granted"),
    true,
  );

  const grants = await prisma.plusGiftGrant.findMany({
    where: { canonicalUserId: userIds.concurrentGift, campaignKey },
  });
  assert.equal(grants.length, 1);

  const subscriptions = await prisma.subscription.findMany({
    where: { giftGrantId: grants[0]?.id },
  });
  assert.equal(subscriptions.length, 1);
  assert.equal(subscriptions[0]?.accessSource, "gift");
});

test("paid timeline conflict is persisted for admin review and does not grant access", { skip: !enabled }, async () => {
  await prisma.user.create({
    data: {
      id: userIds.paidConflict,
      name: "Paid conflict",
      email: `paid-conflict-${suffix}@example.test`,
      emailVerifiedAt: qualifiedAt,
      createdAt: qualifiedAt,
      status: "active",
    },
  });

  const { ensurePersonalWorkspaceForUser } = await import("@/lib/workspaces/service");
  const workspace = await ensurePersonalWorkspaceForUser(userIds.paidConflict);
  await prisma.subscription.create({
    data: {
      workspaceId: workspace.id,
      planId: plusPlanId,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: new Date("2026-09-15T00:00:00.000Z"),
      currentPeriodEnd: new Date("2026-11-15T00:00:00.000Z"),
      accessSource: "paid",
    },
  });

  const { grantEligibleSignupPlusGift } = await import("@/lib/revenue/plus-gift");
  const result = await grantEligibleSignupPlusGift(userIds.paidConflict);
  assert.equal(result.status, "needs_review");
  if (result.status === "needs_review") assert.equal(result.reason, "PAID_TIMELINE_EXISTS");

  const reviewGrant = await prisma.plusGiftGrant.findUnique({
    where: {
      campaignKey_canonicalUserId: {
        campaignKey,
        canonicalUserId: userIds.paidConflict,
      },
    },
  });
  assert.equal(reviewGrant?.status, "needs_review");
  assert.equal(reviewGrant?.adminReason, "PAID_TIMELINE_EXISTS");

  const giftSubscriptions = await prisma.subscription.count({
    where: { workspaceId: workspace.id, accessSource: "gift" },
  });
  assert.equal(giftSubscriptions, 0);
});

test("future Plus is not an entitlement and downgrade preserves existing overage while blocking growth", { skip: !enabled }, async () => {
  const now = new Date();
  await prisma.user.createMany({
    data: [
      { id: userIds.downgradeOwner, name: "Owner", status: "active" },
      { id: userIds.downgradeAdmin, name: "Admin", status: "active" },
      { id: userIds.downgradeContent, name: "Content", status: "active" },
    ],
  });
  await prisma.workspace.create({
    data: {
      id: downgradeWorkspaceId,
      type: WorkspaceType.organization,
      displayName: "Plus downgrade integration",
      slug: downgradeWorkspaceSlug,
      createdByUserId: userIds.downgradeOwner,
      members: {
        create: [
          { userId: userIds.downgradeOwner, role: WorkspaceMemberRole.owner },
          { userId: userIds.downgradeAdmin, role: WorkspaceMemberRole.admin },
          { userId: userIds.downgradeContent, role: WorkspaceMemberRole.content },
        ],
      },
    },
  });

  await prisma.subscription.create({
    data: {
      workspaceId: downgradeWorkspaceId,
      planId: plusPlanId,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: new Date(now.getTime() + 10 * 86_400_000),
      currentPeriodEnd: new Date(now.getTime() + 40 * 86_400_000),
      accessSource: "paid",
    },
  });

  const { getWorkspaceEntitlementState } = await import("@/lib/revenue/entitlements");
  const futureOnly = await getWorkspaceEntitlementState(downgradeWorkspaceId);
  assert.equal(futureOnly.plan.id, freePlanId);
  assert.equal(futureOnly.limits.managingMembers, 2);

  const active = await prisma.subscription.create({
    data: {
      workspaceId: downgradeWorkspaceId,
      planId: plusPlanId,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: new Date(now.getTime() - 86_400_000),
      currentPeriodEnd: new Date(now.getTime() + 86_400_000),
      accessSource: "paid",
    },
  });

  const { getWorkspaceQuotaUsage, assertCanReserveWorkspaceMember, WorkspaceQuotaExceededError } =
    await import("@/lib/revenue/quotas");

  const plusUsage = await getWorkspaceQuotaUsage(downgradeWorkspaceId, now);
  assert.equal(plusUsage.managingMembers.used, 3);
  assert.equal(plusUsage.managingMembers.limit, 5);

  await prisma.subscription.update({
    where: { id: active.id },
    data: { currentPeriodEnd: new Date(now.getTime() - 1_000) },
  });

  const freeUsage = await getWorkspaceQuotaUsage(downgradeWorkspaceId, now);
  assert.equal(freeUsage.managingMembers.used, 3);
  assert.equal(freeUsage.managingMembers.limit, 2);
  assert.equal(
    await prisma.workspaceMember.count({
      where: { workspaceId: downgradeWorkspaceId, status: "active" },
    }),
    3,
  );

  await assert.rejects(
    () => prisma.$transaction((tx) => assertCanReserveWorkspaceMember(tx, downgradeWorkspaceId, now)),
    (error: unknown) => error instanceof WorkspaceQuotaExceededError,
  );
});
