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
  // The public maker resolver intentionally excludes private organization profiles.
  // Publish this fixture so an old-slug alias remains a valid public identity.
  await prisma.workspacePublicProfile.create({
    data: { workspaceId: sourceId, visibility: "public" },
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


test("public independent personal identity survives account sync", { skip: !enabled }, async () => {
  const policyUserId = `phase3-policy-user-${suffix}`;
  let personalWorkspaceId: string | null = null;

  await prisma.user.create({
    data: {
      id: policyUserId,
      username: `p3-${suffix}`,
      name: "Account name before",
      avatar: "ravag",
      status: "active",
    },
  });

  try {
    const {
      ensurePersonalWorkspaceForUser,
      syncPersonalWorkspaceProfile,
    } = await import("@/lib/workspaces/service");

    const personal = await ensurePersonalWorkspaceForUser(policyUserId);
    personalWorkspaceId = personal.id;

    await prisma.userPublicProfile.create({
      data: {
        userId: policyUserId,
        displayName: "Independent public name",
        avatarRef: "violet",
        followAccountIdentity: false,
        visibility: "public",
      },
    });
    await prisma.workspace.update({
      where: { id: personal.id },
      data: {
        displayName: "Independent public name",
        avatar: "violet",
        bio: "Independent public bio",
      },
    });
    await prisma.user.update({
      where: { id: policyUserId },
      data: {
        name: "Account name after",
        avatar: "startup",
        bio: "Private account bio changed",
      },
    });

    await syncPersonalWorkspaceProfile(policyUserId);

    const persisted = await prisma.workspace.findUnique({
      where: { id: personal.id },
      select: { displayName: true, avatar: true, bio: true, slug: true },
    });
    assert.equal(persisted?.displayName, "Independent public name");
    assert.equal(persisted?.avatar, "violet");
    assert.equal(persisted?.bio, "Independent public bio");
    assert.equal(persisted?.slug, personal.slug);

    const { resolvePublisherIdentity } = await import("@/lib/public-profiles/publisher-identity");
    const publicIdentity = await resolvePublisherIdentity(personal.id);
    assert.equal(publicIdentity?.displayName, "Independent public name");
    assert.equal(publicIdentity?.image, "violet");
  } finally {
    await prisma.userPublicProfile.deleteMany({ where: { userId: policyUserId } });
    if (personalWorkspaceId) {
      await prisma.workspace.deleteMany({ where: { id: personalWorkspaceId } });
    }
    await prisma.user.deleteMany({ where: { id: policyUserId } });
  }
});

test("explicit unauthorized publisher selection fails closed without personal fallback", { skip: !enabled }, async () => {
  const { resolveContentWorkspaceForUser } = await import("@/lib/workspaces/service");

  await assert.rejects(
    () => resolveContentWorkspaceForUser(ownerId, forbiddenId),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "WORKSPACE_CONTENT_FORBIDDEN",
    ),
  );
});

test("a newly created independent identity does not inherit Plus or gift access", { skip: !enabled }, async () => {
  const { BillingCycle, SubscriptionStatus } = await import("@prisma/client");
  const { createOrganizationWorkspace } = await import("@/lib/workspaces/service");
  const planKey = `phase3-plan-${suffix}`;
  let newWorkspaceId: string | null = null;

  const plan = await prisma.plan.create({
    data: {
      key: planKey,
      name: "Phase 3 Plus fixture",
      monthlyPrice: 1000,
      yearlyPrice: 0,
      currency: "IRT",
      active: true,
      entitlements: {},
    },
  });
  const now = new Date();
  const later = new Date(now.getTime() + 86_400_000);
  const sourceSubscription = await prisma.subscription.create({
    data: {
      workspaceId: sourceId,
      planId: plan.id,
      status: SubscriptionStatus.active,
      billingCycle: BillingCycle.monthly,
      currentPeriodStart: now,
      currentPeriodEnd: later,
      accessSource: "phase3_test",
    },
  });

  try {
    const created = await createOrganizationWorkspace({
      userId: ownerId,
      displayName: "Phase 3 independent brand",
      slug: `phase3-independent-${suffix}`,
      organizationType: "brand",
    });
    newWorkspaceId = created.id;

    assert.equal(
      await prisma.subscription.count({ where: { workspaceId: sourceId, id: sourceSubscription.id } }),
      1,
    );
    assert.equal(await prisma.subscription.count({ where: { workspaceId: created.id } }), 0);
    assert.equal(await prisma.plusGiftGrant.count({ where: { workspaceId: created.id } }), 0);
  } finally {
    if (newWorkspaceId) {
      await prisma.workspace.deleteMany({ where: { id: newWorkspaceId } });
    }
    await prisma.subscription.deleteMany({ where: { id: sourceSubscription.id } });
    await prisma.plan.deleteMany({ where: { id: plan.id } });
  }
});


test("public introduction and internal access can be revoked independently", { skip: !enabled }, async () => {
  const { WorkspaceMemberRole, WorkspaceTeamMemberStatus, WorkspaceTeamMemberType } = await import("@prisma/client");
  const collaboratorId = `phase3-separation-user-${suffix}`;

  await prisma.user.create({
    data: {
      id: collaboratorId,
      name: "Phase 3 collaborator",
      status: "active",
    },
  });

  try {
    const access = await prisma.workspaceMember.create({
      data: {
        workspaceId: sourceId,
        userId: collaboratorId,
        role: WorkspaceMemberRole.content,
        status: "active",
      },
    });
    const publicMember = await prisma.workspaceTeamMember.create({
      data: {
        workspaceId: sourceId,
        userId: collaboratorId,
        memberType: WorkspaceTeamMemberType.registered,
        displayName: "Phase 3 public collaborator",
        publicTitle: "Designer",
        status: WorkspaceTeamMemberStatus.active,
        consentAt: new Date(),
        consentVisible: true,
        managerVisible: true,
      },
    });

    const { revokeWorkspaceAccessMember } = await import("@/lib/workspaces/access-management");
    await revokeWorkspaceAccessMember({
      actorUserId: ownerId,
      workspaceId: sourceId,
      memberId: access.id,
    });

    const [revokedAccess, stillPublic] = await Promise.all([
      prisma.workspaceMember.findUnique({ where: { id: access.id }, select: { status: true } }),
      prisma.workspaceTeamMember.findUnique({
        where: { id: publicMember.id },
        select: { status: true, consentVisible: true, managerVisible: true },
      }),
    ]);
    assert.equal(revokedAccess?.status, "revoked");
    assert.equal(stillPublic?.status, WorkspaceTeamMemberStatus.active);
    assert.equal(stillPublic?.consentVisible, true);
    assert.equal(stillPublic?.managerVisible, true);

    const { assertWorkspaceContentAccess } = await import("@/lib/workspaces/service");
    await assert.rejects(
      () => assertWorkspaceContentAccess(collaboratorId, sourceId),
      (error: unknown) => Boolean(
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "WORKSPACE_CONTENT_FORBIDDEN",
      ),
    );

    await prisma.workspaceMember.update({
      where: { id: access.id },
      data: { status: "active" },
    });

    const { updateManagedPublicTeamMember } = await import("@/lib/workspaces/public-team");
    await updateManagedPublicTeamMember({
      actorUserId: ownerId,
      workspaceId: sourceId,
      memberId: publicMember.id,
      remove: true,
    });

    const [stillAuthorized, removedPublic] = await Promise.all([
      prisma.workspaceMember.findUnique({ where: { id: access.id }, select: { status: true, role: true } }),
      prisma.workspaceTeamMember.findUnique({ where: { id: publicMember.id }, select: { status: true } }),
    ]);
    assert.equal(stillAuthorized?.status, "active");
    assert.equal(stillAuthorized?.role, WorkspaceMemberRole.content);
    assert.equal(removedPublic?.status, WorkspaceTeamMemberStatus.revoked);
  } finally {
    await prisma.user.deleteMany({ where: { id: collaboratorId } });
  }
});

test("access management is identity-scoped and owner role is protected", { skip: !enabled }, async () => {
  const sourceOwner = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: sourceId, userId: ownerId } },
    select: { id: true },
  });
  const targetOwner = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: targetId, userId: ownerId } },
    select: { id: true },
  });
  assert.ok(sourceOwner);
  assert.ok(targetOwner);

  const {
    revokeWorkspaceAccessMember,
    updateWorkspaceAccessMember,
  } = await import("@/lib/workspaces/access-management");

  await assert.rejects(
    () => revokeWorkspaceAccessMember({
      actorUserId: ownerId,
      workspaceId: sourceId,
      memberId: targetOwner!.id,
    }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "WORKSPACE_MEMBER_NOT_FOUND",
    ),
  );

  await assert.rejects(
    () => updateWorkspaceAccessMember({
      actorUserId: ownerId,
      workspaceId: sourceId,
      memberId: sourceOwner!.id,
      role: "admin",
    }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "WORKSPACE_OWNER_PROTECTED",
    ),
  );
});
