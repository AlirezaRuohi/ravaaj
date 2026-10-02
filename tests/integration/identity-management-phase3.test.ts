import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const ownerId = `phase3-owner-${suffix}`;
const sourceId = `phase3-source-${suffix}`;
const targetId = `phase3-target-${suffix}`;
const forbiddenId = `phase3-forbidden-${suffix}`;
const sourceSlug = `phase3-source-${suffix}`;
const targetSlug = `phase3-target-${suffix}`;
const forbiddenSlug = `phase3-forbidden-${suffix}`;
const renamedSlug = `phase3-renamed-${suffix}`;
const productSlug = `phase3-product-${suffix}`;
const campaignSlug = `phase3-campaign-${suffix}`;

let prisma: typeof import("@/lib/db/prisma").prisma;

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  const { WorkspaceMemberRole, WorkspaceType } = await import("@prisma/client");

  await prisma.user.create({ data: { id: ownerId, name: "Phase 3 owner", status: "active" } });
  await prisma.workspace.createMany({
    data: [
      { id: sourceId, type: WorkspaceType.organization, displayName: "Phase 3 source", slug: sourceSlug, createdByUserId: ownerId },
      { id: targetId, type: WorkspaceType.organization, displayName: "Phase 3 target", slug: targetSlug, createdByUserId: ownerId },
      { id: forbiddenId, type: WorkspaceType.organization, displayName: "Phase 3 forbidden", slug: forbiddenSlug },
    ],
  });
  await prisma.workspaceMember.createMany({
    data: [
      { workspaceId: sourceId, userId: ownerId, role: WorkspaceMemberRole.owner, status: "active" },
      { workspaceId: targetId, userId: ownerId, role: WorkspaceMemberRole.owner, status: "active" },
    ],
  });
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.mediaAsset.deleteMany({ where: { id: { startsWith: `phase3-media-${suffix}` } } });
  await prisma.product.deleteMany({ where: { slug: productSlug } });
  await prisma.campaign.deleteMany({ where: { slug: campaignSlug } });
  await prisma.workspaceSlugAlias.deleteMany({
    where: { workspaceId: { in: [sourceId, targetId, forbiddenId] } },
  });
  await prisma.workspace.deleteMany({ where: { id: { in: [sourceId, targetId, forbiddenId] } } });
  await prisma.user.deleteMany({ where: { id: ownerId } });
  await prisma.$disconnect();
});

test("explicit slug rename preserves the old public URL as an alias", { skip: !enabled }, async () => {
  const { renameWorkspaceSlug } = await import("@/lib/workspaces/service");
  const { getPublicMakerIdentity } = await import("@/lib/public-profiles/makers");

  const result = await renameWorkspaceSlug({
    actorUserId: ownerId,
    workspaceId: sourceId,
    slug: renamedSlug,
  });
  assert.equal(result.changed, true);
  assert.equal(result.previousSlug, sourceSlug);
  assert.equal(result.slug, renamedSlug);

  const workspace = await prisma.workspace.findUnique({ where: { id: sourceId }, select: { slug: true } });
  assert.equal(workspace?.slug, renamedSlug);

  const alias = await prisma.workspaceSlugAlias.findUnique({ where: { slug: sourceSlug } });
  assert.equal(alias?.workspaceId, sourceId);

  const oldUrlIdentity = await getPublicMakerIdentity(sourceSlug);
  assert.equal(oldUrlIdentity?.id, sourceId);
  assert.equal(oldUrlIdentity?.slug, renamedSlug);
});

test("ownership transfer moves public owner growth state and media without rewriting the actor", { skip: !enabled }, async () => {
  const { ReviewStatus } = await import("@prisma/client");

  const product = await prisma.product.create({
    data: {
      slug: productSlug,
      title: "Phase 3 transfer product",
      status: ReviewStatus.published,
      creatorId: ownerId,
      createdByUserId: ownerId,
      ownerWorkspaceId: sourceId,
    },
  });
  await prisma.growthFeedbackForm.create({
    data: {
      workspaceId: sourceId,
      productId: product.id,
      title: "Phase 3 feedback",
      prompt: "Feedback?",
      status: "active",
      createdByUserId: ownerId,
    },
  });
  await prisma.performanceAlertRule.create({
    data: {
      workspaceId: sourceId,
      productId: product.id,
      metric: "views",
      operator: "gt",
      threshold: 10,
      status: "active",
      createdByUserId: ownerId,
    },
  });
  await prisma.productSpecialOffer.create({
    data: {
      workspaceId: sourceId,
      productId: product.id,
      title: "Phase 3 offer",
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 86_400_000),
      status: "active",
      createdByUserId: ownerId,
    },
  });
  await prisma.mediaAsset.create({
    data: {
      id: `phase3-media-${suffix}`,
      uploaderUserId: ownerId,
      workspaceId: sourceId,
      ownerType: "product",
      ownerId: product.id,
      assetType: "image",
      usageContext: "gallery",
      storageProvider: "vercel-blob",
      storageAccess: "public",
      pathname: `phase3/${suffix}.webp`,
      url: `https://example.test/phase3/${suffix}.webp`,
      mimeType: "image/webp",
      originalName: "phase3.webp",
      storedName: "phase3.webp",
      size: 1024,
      sourceSize: 1024,
      sha256: "a".repeat(64),
      status: "approved",
      reviewStatus: "approved",
      publicVisibility: "public",
    },
  });

  const { transferContentOwnership } = await import("@/lib/workspaces/ownership-transfer");
  await assert.rejects(
    () => transferContentOwnership({
      actorUserId: ownerId,
      sourceWorkspaceId: sourceId,
      targetWorkspaceId: targetId,
      entityType: "product",
      slug: productSlug,
    }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
    ),
  );
  assert.equal(
    (await prisma.product.findUnique({ where: { id: product.id }, select: { ownerWorkspaceId: true } }))?.ownerWorkspaceId,
    sourceId,
  );

  await Promise.all([
    prisma.growthFeedbackForm.updateMany({ where: { productId: product.id }, data: { status: "paused" } }),
    prisma.performanceAlertRule.updateMany({ where: { productId: product.id }, data: { status: "paused" } }),
  ]);

  const result = await transferContentOwnership({
    actorUserId: ownerId,
    sourceWorkspaceId: sourceId,
    targetWorkspaceId: targetId,
    entityType: "product",
    slug: productSlug,
  });

  assert.equal(result.targetWorkspaceId, targetId);
  assert.equal(result.mediaAssetsMoved, 1);
  assert.deepEqual(result.warnings, []);

  const moved = await prisma.product.findUnique({
    where: { id: product.id },
    select: { ownerWorkspaceId: true, creatorId: true, createdByUserId: true },
  });
  assert.equal(moved?.ownerWorkspaceId, targetId);
  assert.equal(moved?.creatorId, ownerId);
  assert.equal(moved?.createdByUserId, ownerId);

  const [form, alert, offer, media] = await Promise.all([
    prisma.growthFeedbackForm.findFirst({ where: { productId: product.id }, select: { workspaceId: true } }),
    prisma.performanceAlertRule.findFirst({ where: { productId: product.id }, select: { workspaceId: true } }),
    prisma.productSpecialOffer.findFirst({ where: { productId: product.id }, select: { workspaceId: true } }),
    prisma.mediaAsset.findUnique({ where: { id: `phase3-media-${suffix}` }, select: { workspaceId: true } }),
  ]);
  assert.equal(form?.workspaceId, targetId);
  assert.equal(alert?.workspaceId, targetId);
  assert.equal(offer?.workspaceId, targetId);
  assert.equal(media?.workspaceId, targetId);
});

test("financial campaigns and unauthorized target identities fail closed", { skip: !enabled }, async () => {
  const { ReviewStatus } = await import("@prisma/client");
  const campaign = await prisma.campaign.create({
    data: {
      slug: campaignSlug,
      title: "Phase 3 financial campaign",
      status: ReviewStatus.published,
      lifecycleStatus: "active",
      currentAmount: 1000,
      creatorId: ownerId,
      createdByUserId: ownerId,
      ownerWorkspaceId: sourceId,
    },
  });

  const { transferContentOwnership } = await import("@/lib/workspaces/ownership-transfer");
  await assert.rejects(
    () => transferContentOwnership({
      actorUserId: ownerId,
      sourceWorkspaceId: sourceId,
      targetWorkspaceId: targetId,
      entityType: "campaign",
      slug: campaignSlug,
    }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "OWNERSHIP_FINANCIAL_LOCKED",
    ),
  );

  // Move the product back to the source first so the source check is valid,
  // then prove an identity without an active owner/admin membership cannot receive it.
  await prisma.product.update({ where: { slug: productSlug }, data: { ownerWorkspaceId: sourceId } });
  await assert.rejects(
    () => transferContentOwnership({
      actorUserId: ownerId,
      sourceWorkspaceId: sourceId,
      targetWorkspaceId: forbiddenId,
      entityType: "product",
      slug: productSlug,
    }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "WORKSPACE_OWNERSHIP_TRANSFER_FORBIDDEN",
    ),
  );

  assert.equal(
    (await prisma.campaign.findUnique({ where: { id: campaign.id }, select: { ownerWorkspaceId: true } }))?.ownerWorkspaceId,
    sourceId,
  );
});
