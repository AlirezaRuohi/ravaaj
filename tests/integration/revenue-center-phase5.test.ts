import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const financeUserId = `phase5-finance-${suffix}`;
const contentUserId = `phase5-content-${suffix}`;
const outsiderUserId = `phase5-outsider-${suffix}`;
const workspaceId = `phase5-workspace-${suffix}`;
const workspaceSlug = `phase5-workspace-${suffix}`;

let prisma: typeof import("@/lib/db/prisma").prisma;
let proPlanId = "";

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  const { WorkspaceMemberRole, WorkspaceType } = await import("@prisma/client");

  await prisma.user.createMany({
    data: [
      { id: financeUserId, name: "Phase 5 finance", status: "active" },
      { id: contentUserId, name: "Phase 5 content", status: "active" },
      { id: outsiderUserId, name: "Phase 5 outsider", status: "active" },
    ],
  });
  await prisma.workspace.create({
    data: {
      id: workspaceId,
      type: WorkspaceType.organization,
      displayName: "Phase 5 revenue workspace",
      slug: workspaceSlug,
      createdByUserId: financeUserId,
    },
  });
  await prisma.workspaceMember.createMany({
    data: [
      {
        workspaceId,
        userId: financeUserId,
        role: WorkspaceMemberRole.finance,
        status: "active",
      },
      {
        workspaceId,
        userId: contentUserId,
        role: WorkspaceMemberRole.content,
        status: "active",
      },
    ],
  });

  await prisma.plan.upsert({
    where: { key: "free" },
    update: {},
    create: {
      key: "free",
      name: "رایگان",
      monthlyPrice: 0,
      yearlyPrice: 0,
      currency: "IRT",
      active: true,
      entitlements: {
        basic_analytics: true,
        products: true,
        needs: true,
        campaigns: true,
      },
    },
  });
  const pro = await prisma.plan.upsert({
    where: { key: "pro" },
    update: {},
    create: {
      key: "pro",
      name: "رواج پلاس",
      monthlyPrice: 100000,
      yearlyPrice: 0,
      currency: "IRT",
      active: true,
      entitlements: {
        basic_analytics: true,
        advanced_analytics: true,
        products: true,
        needs: true,
        campaigns: true,
      },
    },
  });
  proPlanId = pro.id;
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.subscription.deleteMany({ where: { workspaceId } });
  await prisma.plusGiftGrant.deleteMany({ where: { workspaceId } });
  await prisma.workspace.deleteMany({ where: { id: workspaceId } });
  await prisma.user.deleteMany({
    where: { id: { in: [financeUserId, contentUserId, outsiderUserId] } },
  });
  await prisma.$disconnect();
});

test("phase 5 explicit workspace resolution does not fall back across identities", { skip: !enabled }, async () => {
  const {
    assertRevenueFinanceRole,
    resolveRevenueWorkspaceMembership,
    revenueRoleSummary,
  } = await import("@/lib/revenue/revenue-center");

  const finance = await resolveRevenueWorkspaceMembership(financeUserId, workspaceId);
  assert.equal(finance.workspace.id, workspaceId);
  assert.deepEqual(revenueRoleSummary(finance.role), {
    role: finance.role,
    canManageContent: false,
    canManageFinance: true,
  });
  assert.doesNotThrow(() => assertRevenueFinanceRole(finance.role));

  const content = await resolveRevenueWorkspaceMembership(contentUserId, workspaceId);
  assert.equal(content.workspace.id, workspaceId);
  assert.deepEqual(revenueRoleSummary(content.role), {
    role: content.role,
    canManageContent: true,
    canManageFinance: false,
  });
  assert.throws(() => assertRevenueFinanceRole(content.role));

  await assert.rejects(
    () => resolveRevenueWorkspaceMembership(outsiderUserId, workspaceId),
    (error: unknown) => Boolean(
      error
      && typeof error === "object"
      && "code" in error
      && error.code === "WORKSPACE_REVENUE_FORBIDDEN",
    ),
  );
});

test("phase 5 future subscription never becomes an effective Plus plan before its start", { skip: !enabled }, async () => {
  const { BillingCycle, SubscriptionStatus } = await import("@prisma/client");
  const { getWorkspaceEntitlementState } = await import("@/lib/revenue/entitlements");

  const now = new Date();
  const futureStart = new Date(now.getTime() + 60 * 60 * 1000);
  const futureEnd = new Date(now.getTime() + 32 * 24 * 60 * 60 * 1000);
  const subscription = await prisma.subscription.create({
    data: {
      workspaceId,
      planId: proPlanId,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: futureStart,
      currentPeriodEnd: futureEnd,
      accessSource: "paid",
    },
  });

  const before = await getWorkspaceEntitlementState(workspaceId);
  assert.equal(before.plan.key, "free");

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: {
      currentPeriodStart: new Date(Date.now() - 60_000),
      currentPeriodEnd: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const active = await getWorkspaceEntitlementState(workspaceId);
  assert.equal(active.plan.key, "pro");

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { currentPeriodEnd: new Date(Date.now() - 1) },
  });
  const ended = await getWorkspaceEntitlementState(workspaceId);
  assert.equal(ended.plan.key, "free");
});
