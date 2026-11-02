import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const ownerId = `phase6-owner-${suffix}`;
const financeId = `phase6-finance-${suffix}`;
const workspaceId = `phase6-workspace-${suffix}`;
const otherWorkspaceId = `phase6-other-${suffix}`;
const workspaceSlug = `phase6-workspace-${suffix}`.slice(0, 48);
const otherWorkspaceSlug = `phase6-other-${suffix}`.slice(0, 48);
const productSlug = `phase6-product-${suffix}`.slice(0, 80);

let prisma: typeof import("@/lib/db/prisma").prisma;
let plusPlanId = "";
let productId = "";

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  const { WorkspaceMemberRole, WorkspaceType, ReviewStatus } = await import("@prisma/client");

  await prisma.user.createMany({
    data: [
      { id: ownerId, name: "Phase 6 owner", status: "active" },
      { id: financeId, name: "Phase 6 finance", status: "active" },
    ],
  });

  await prisma.workspace.createMany({
    data: [
      {
        id: workspaceId,
        type: WorkspaceType.organization,
        displayName: "Phase 6 growth workspace",
        slug: workspaceSlug,
        createdByUserId: ownerId,
      },
      {
        id: otherWorkspaceId,
        type: WorkspaceType.organization,
        displayName: "Phase 6 other workspace",
        slug: otherWorkspaceSlug,
        createdByUserId: ownerId,
      },
    ],
  });

  await prisma.workspaceMember.createMany({
    data: [
      { workspaceId, userId: ownerId, role: WorkspaceMemberRole.owner, status: "active" },
      { workspaceId, userId: financeId, role: WorkspaceMemberRole.finance, status: "active" },
      { workspaceId: otherWorkspaceId, userId: ownerId, role: WorkspaceMemberRole.owner, status: "active" },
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
      entitlements: {},
    },
  });

  const plus = await prisma.plan.upsert({
    where: { key: "pro" },
    update: {},
    create: {
      key: "pro",
      name: "رواج پلاس",
      monthlyPrice: 100000,
      yearlyPrice: 0,
      currency: "IRT",
      active: true,
      entitlements: {},
    },
  });
  plusPlanId = plus.id;

  const product = await prisma.product.create({
    data: {
      slug: productSlug,
      title: "محصول تست فاز شش",
      creatorId: ownerId,
      createdByUserId: ownerId,
      ownerWorkspaceId: workspaceId,
      status: ReviewStatus.published,
      publishedAt: new Date(),
    },
  });
  productId = product.id;
});

beforeEach(async () => {
  if (!enabled || !prisma) return;
  await prisma.growthFeedbackResponse.deleteMany({ where: { form: { productId } } });
  await prisma.growthFeedbackForm.deleteMany({ where: { productId } });
  await prisma.performanceAlertRule.deleteMany({ where: { productId } });
  await prisma.productSpecialOffer.deleteMany({ where: { productId } });
  await prisma.subscription.deleteMany({ where: { workspaceId } });
  await prisma.analyticsEvent.deleteMany({ where: { workspaceId, source: "growth_tools" } });
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.growthFeedbackResponse.deleteMany({ where: { form: { productId } } });
  await prisma.growthFeedbackForm.deleteMany({ where: { productId } });
  await prisma.performanceAlertRule.deleteMany({ where: { productId } });
  await prisma.productSpecialOffer.deleteMany({ where: { productId } });
  await prisma.analyticsEvent.deleteMany({ where: { workspaceId } });
  await prisma.subscription.deleteMany({ where: { workspaceId: { in: [workspaceId, otherWorkspaceId] } } });
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.workspace.deleteMany({ where: { id: { in: [workspaceId, otherWorkspaceId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ownerId, financeId] } } });
  await prisma.$disconnect();
});

test("phase 6 rejects workspace mixing and finance-only content access", { skip: !enabled }, async () => {
  const { getGrowthToolsForManager, GrowthToolError } = await import("@/lib/revenue/growth-tools");

  await assert.rejects(
    () => getGrowthToolsForManager(ownerId, productSlug, otherWorkspaceId),
    (error: unknown) =>
      error instanceof GrowthToolError
      && error.code === "WORKSPACE_MISMATCH"
      && error.status === 409,
  );

  await assert.rejects(
    () => getGrowthToolsForManager(financeId, productSlug, workspaceId),
    (error: unknown) =>
      error instanceof GrowthToolError
      && error.code === "ROLE_FORBIDDEN"
      && error.status === 403,
  );
});

test("phase 6 free plan gates feedback and alerts while keeping one product offer", { skip: !enabled }, async () => {
  const { getGrowthToolsForManager } = await import("@/lib/revenue/growth-tools");
  const view = await getGrowthToolsForManager(ownerId, productSlug, workspaceId);

  assert.equal(view.plan.key, "free");
  assert.equal(view.limits.feedbackForms, 0);
  assert.equal(view.limits.performanceAlerts, 0);
  assert.equal(view.limits.specialOffers, 1);
  assert.equal(view.gates.feedback.reason, "plan");
  assert.equal(view.gates.alert.reason, "plan");
  assert.equal(view.gates.offer.reason, "available");
});

test("phase 6 serializes concurrent quota activation", { skip: !enabled }, async () => {
  const { createGrowthTool, updateGrowthTool, GrowthToolError } = await import("@/lib/revenue/growth-tools");
  const now = new Date();
  const end = new Date(now.getTime() + 86_400_000).toISOString();

  const first = await createGrowthTool({
    userId: ownerId,
    slug: productSlug,
    tool: "offer",
    requestedWorkspaceId: workspaceId,
    body: { tool: "offer", title: "پیشنهاد اول", startsAt: now.toISOString(), endsAt: end, status: "paused" },
  });
  const second = await createGrowthTool({
    userId: ownerId,
    slug: productSlug,
    tool: "offer",
    requestedWorkspaceId: workspaceId,
    body: { tool: "offer", title: "پیشنهاد دوم", startsAt: now.toISOString(), endsAt: end, status: "paused" },
  });

  const results = await Promise.allSettled([
    updateGrowthTool({
      userId: ownerId,
      slug: productSlug,
      tool: "offer",
      id: first.id,
      requestedWorkspaceId: workspaceId,
      body: { tool: "offer", id: first.id, status: "active" },
    }),
    updateGrowthTool({
      userId: ownerId,
      slug: productSlug,
      tool: "offer",
      id: second.id,
      requestedWorkspaceId: workspaceId,
      body: { tool: "offer", id: second.id, status: "active" },
    }),
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const rejection = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
  assert.ok(rejection);
  assert.equal(rejection.reason instanceof GrowthToolError, true);
  assert.equal(rejection.reason.code, "GROWTH_TOOL_QUOTA_EXCEEDED");

  assert.equal(
    await prisma.productSpecialOffer.count({ where: { productId, status: "active" } }),
    1,
  );
});

test("phase 6 downgrade preserves data, blocks growth, and allows reduction", { skip: !enabled }, async () => {
  const {
    createGrowthTool,
    getGrowthToolsForManager,
    updateGrowthTool,
    GrowthToolError,
  } = await import("@/lib/revenue/growth-tools");
  const { BillingCycle, SubscriptionStatus } = await import("@prisma/client");
  const now = new Date();

  await createGrowthTool({
    userId: ownerId,
    slug: productSlug,
    tool: "offer",
    requestedWorkspaceId: workspaceId,
    body: {
      tool: "offer",
      title: "پیشنهاد اول",
      startsAt: now.toISOString(),
      endsAt: new Date(now.getTime() + 86_400_000).toISOString(),
      status: "active",
    },
  });

  const subscription = await prisma.subscription.create({
    data: {
      workspaceId,
      planId: plusPlanId,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: new Date(now.getTime() - 60_000),
      currentPeriodEnd: new Date(now.getTime() + 86_400_000),
      accessSource: "paid",
    },
  });

  const second = await createGrowthTool({
    userId: ownerId,
    slug: productSlug,
    tool: "offer",
    requestedWorkspaceId: workspaceId,
    body: {
      tool: "offer",
      title: "پیشنهاد دوم",
      startsAt: now.toISOString(),
      endsAt: new Date(now.getTime() + 2 * 86_400_000).toISOString(),
      status: "active",
    },
  });

  assert.equal(
    await prisma.productSpecialOffer.count({ where: { productId, status: "active" } }),
    2,
  );

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { currentPeriodEnd: new Date(Date.now() - 1_000) },
  });

  const downgraded = await getGrowthToolsForManager(ownerId, productSlug, workspaceId);
  assert.equal(downgraded.plan.key, "free");
  assert.equal(downgraded.usage.specialOffers, 2);
  assert.equal(downgraded.limits.specialOffers, 1);
  assert.equal(downgraded.gates.offer.reason, "quota");
  assert.equal(await prisma.productSpecialOffer.count({ where: { productId } }), 2);

  await updateGrowthTool({
    userId: ownerId,
    slug: productSlug,
    tool: "offer",
    id: second.id,
    requestedWorkspaceId: workspaceId,
    body: { tool: "offer", id: second.id, status: "paused" },
  });

  await assert.rejects(
    () => updateGrowthTool({
      userId: ownerId,
      slug: productSlug,
      tool: "offer",
      id: second.id,
      requestedWorkspaceId: workspaceId,
      body: { tool: "offer", id: second.id, status: "active" },
    }),
    (error: unknown) =>
      error instanceof GrowthToolError
      && error.code === "GROWTH_TOOL_QUOTA_EXCEEDED",
  );
});

test("phase 6 public offers honor strict start/end boundaries", { skip: !enabled }, async () => {
  const { getPublicProductGrowthTools } = await import("@/lib/revenue/growth-tools");
  const now = new Date();

  await prisma.productSpecialOffer.createMany({
    data: [
      {
        workspaceId,
        productId,
        title: "منقضی",
        startsAt: new Date(now.getTime() - 2 * 60_000),
        endsAt: new Date(now.getTime()),
        status: "active",
        createdByUserId: ownerId,
      },
      {
        workspaceId,
        productId,
        title: "فعال",
        startsAt: new Date(now.getTime() - 60_000),
        endsAt: new Date(now.getTime() + 60_000),
        status: "active",
        createdByUserId: ownerId,
      },
      {
        workspaceId,
        productId,
        title: "آینده",
        startsAt: new Date(now.getTime() + 1),
        endsAt: new Date(now.getTime() + 60_000),
        status: "active",
        createdByUserId: ownerId,
      },
    ],
  });

  const publicView = await getPublicProductGrowthTools(productSlug, now);
  assert.equal(publicView.schemaReady, true);
  assert.deepEqual(publicView.offers.map((offer) => offer.title), ["فعال"]);
});
