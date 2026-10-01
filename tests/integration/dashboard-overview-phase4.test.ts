import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userId = `dashboard-phase4-user-${suffix}`;
const workspaceAId = `dashboard-phase4-a-${suffix}`;
const workspaceBId = `dashboard-phase4-b-${suffix}`;
const workspaceASlug = `dashboard-phase4-a-${suffix}`;
const workspaceBSlug = `dashboard-phase4-b-${suffix}`;
const productLiveSlug = `dashboard-phase4-live-${suffix}`;
const productDraftSlug = `dashboard-phase4-draft-${suffix}`;
const productOtherSlug = `dashboard-phase4-other-${suffix}`;

let prisma: typeof import("@/lib/db/prisma").prisma;
let seeded:
  | Awaited<ReturnType<typeof fixture>>
  | null = null;

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.product.deleteMany({
    where: { slug: { in: [productLiveSlug, productDraftSlug, productOtherSlug] } },
  });
  await prisma.workspace.deleteMany({ where: { id: { in: [workspaceAId, workspaceBId] } } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

async function fixture() {
  const { ReviewStatus, WorkspaceMemberRole, WorkspaceType } = await import("@prisma/client");

  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId },
  });

  await prisma.workspace.createMany({
    data: [
      {
        id: workspaceAId,
        type: WorkspaceType.organization,
        displayName: "هویت تست فاز چهار",
        slug: workspaceASlug,
        createdByUserId: userId,
      },
      {
        id: workspaceBId,
        type: WorkspaceType.organization,
        displayName: "هویت دیگر تست",
        slug: workspaceBSlug,
        createdByUserId: userId,
      },
    ],
  });

  await prisma.workspaceMember.createMany({
    data: [
      { workspaceId: workspaceAId, userId, role: WorkspaceMemberRole.owner, status: "active" },
      { workspaceId: workspaceBId, userId, role: WorkspaceMemberRole.owner, status: "active" },
    ],
  });

  const live = await prisma.product.create({
    data: {
      slug: productLiveSlug,
      title: "محصول زنده فاز چهار",
      creatorId: userId,
      ownerWorkspaceId: workspaceAId,
      createdByUserId: userId,
      status: ReviewStatus.published,
      gallery: ["https://example.test/a.jpg", "https://example.test/b.jpg"],
    },
  });
  await prisma.product.create({
    data: {
      slug: productDraftSlug,
      title: "پیش‌نویس فاز چهار",
      creatorId: userId,
      ownerWorkspaceId: workspaceAId,
      createdByUserId: userId,
      status: ReviewStatus.draft,
    },
  });
  await prisma.product.create({
    data: {
      slug: productOtherSlug,
      title: "محصول فضای دیگر",
      creatorId: userId,
      ownerWorkspaceId: workspaceBId,
      createdByUserId: userId,
      status: ReviewStatus.published,
    },
  });

  const form = await prisma.growthFeedbackForm.create({
    data: {
      workspaceId: workspaceAId,
      productId: live.id,
      title: "فرم تست",
      prompt: "نظر شما چیست؟",
      status: "active",
      createdByUserId: userId,
    },
  });
  const response = await prisma.growthFeedbackResponse.create({
    data: {
      formId: form.id,
      rating: 5,
      message: "بازخورد تست فاز چهار",
    },
  });
  await prisma.productSpecialOffer.create({
    data: {
      workspaceId: workspaceAId,
      productId: live.id,
      title: "پیشنهاد تست",
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 86_400_000),
      status: "active",
      createdByUserId: userId,
    },
  });

  return { live, response, workspaceType: WorkspaceType.organization };
}

test("dashboard phase 4 overview stays workspace-scoped and reports real product usage", { skip: !enabled }, async () => {
  seeded ??= await fixture();
  const { workspaceType } = seeded;
  const { loadDashboardOverviewContent } = await import("@/lib/dashboard/overview");

  const content = await loadDashboardOverviewContent({
    workspaceId: workspaceAId,
    workspaceType,
    userId,
  });

  assert.equal(content.metrics.publishedProducts, 1);
  assert.equal(content.metrics.needsActionProducts, 1);
  assert.equal(content.products.some((product) => product.slug === productOtherSlug), false);

  const liveProduct = content.products.find((product) => product.slug === productLiveSlug);
  assert.ok(liveProduct);
  assert.equal(liveProduct.galleryImagesUsed, 2);
  assert.equal(liveProduct.activeSpecialOffers, 1);
  assert.ok(content.actions.some((action) => action.kind === "draft"));
  assert.ok(content.actions.some((action) => action.kind === "feedback"));
});

test("opening growth management marks feedback seen and removes the dashboard feedback action", { skip: !enabled }, async () => {
  seeded ??= await fixture();
  const { response, workspaceType } = seeded;

  const { getGrowthToolsForManager, markGrowthFeedbackSeenForManager } = await import("@/lib/revenue/growth-tools");
  const { loadDashboardOverviewContent } = await import("@/lib/dashboard/overview");

  const beforeSeen = await prisma.growthFeedbackResponse.findUnique({ where: { id: response.id } });
  assert.equal(beforeSeen?.seenAt, null);

  const managerView = await getGrowthToolsForManager(userId, productLiveSlug);
  assert.ok(managerView.feedbackResponses.some((item) => item.id === response.id && item.seenAt === null));
  assert.equal(managerView.unreadFeedbackCount, 1);

  await markGrowthFeedbackSeenForManager(userId, productLiveSlug);
  const afterSeen = await prisma.growthFeedbackResponse.findUnique({ where: { id: response.id } });
  assert.ok(afterSeen?.seenAt);

  const content = await loadDashboardOverviewContent({
    workspaceId: workspaceAId,
    workspaceType,
    userId,
  });
  assert.equal(content.actions.some((action) => action.kind === "feedback"), false);
});
