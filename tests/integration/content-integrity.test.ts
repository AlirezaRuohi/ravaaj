import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const ids = {
  owner: `test-owner-${suffix}`,
  attacker: `test-attacker-${suffix}`,
  source: `test-source-${suffix}`,
  target: `test-target-${suffix}`,
  productSlug: `test-product-${suffix}`,
  needSlug: `test-need-${suffix}`,
  campaignSlug: `test-campaign-${suffix}`,
  mergeProductSlug: `test-merge-product-${suffix}`,
};

let prisma: typeof import("@/lib/db/prisma").prisma;
let redis: typeof import("@/lib/redis").redis;

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  ({ redis } = await import("@/lib/redis"));
  await redis.ping();
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.adminRecord.deleteMany({
    where: {
      OR: [
        { recordId: { contains: suffix } },
        { data: { path: ["contentSlug"], string_contains: suffix } },
      ],
    },
  });
  await prisma.supportTicket.deleteMany({
    where: {
      userId: { in: [ids.owner, ids.attacker, ids.source, ids.target] },
    },
  });
  await prisma.campaign.deleteMany({
    where: { slug: { in: [ids.campaignSlug] } },
  });
  await prisma.need.deleteMany({ where: { slug: { in: [ids.needSlug] } } });
  await prisma.product.deleteMany({
    where: { slug: { in: [ids.productSlug, ids.mergeProductSlug] } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: [ids.owner, ids.attacker, ids.source, ids.target] } },
  });
  await redis.del(`user-merge:${ids.source}`);
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
});

test(
  "published edits are reviewed and public deletes are soft",
  { skip: !enabled },
  async () => {
    const { ReviewStatus } = await import("@prisma/client");
    const { dbAddProductUpdate, dbDeleteProduct } =
      await import("@/lib/data/products");
    const { dbDeleteNeed, dbUpdateNeed } = await import("@/lib/data/needs");
    const { dbDeleteCampaign } = await import("@/lib/data/campaigns");
    const { saveMediaUpload } = await import("@/lib/admin/media-management");

    await prisma.user.create({
      data: {
        id: ids.owner,
        phone: `0900${suffix.replace(/\D/g, "").slice(-7).padStart(7, "0")}`,
        phoneVerifiedAt: new Date(),
      },
    });
    await prisma.user.create({
      data: {
        id: ids.attacker,
        phone: `0935${suffix.replace(/\D/g, "").slice(-7).padStart(7, "1")}`,
        phoneVerifiedAt: new Date(),
      },
    });
    const product = await prisma.product.create({
      data: {
        slug: ids.productSlug,
        title: "محصول تست",
        creatorId: ids.owner,
        status: ReviewStatus.published,
        metadata: { updates: [] },
      },
    });
    const need = await prisma.need.create({
      data: {
        slug: ids.needSlug,
        title: "نیاز تست",
        description: "شرح کامل نیاز تست برای بررسی رفتار ویرایش منتشرشده",
        authorUserId: ids.owner,
        status: ReviewStatus.published,
        metadata: { summary: "خلاصه تست", allowPublic: true },
      },
    });
    const campaign = await prisma.campaign.create({
      data: {
        slug: ids.campaignSlug,
        title: "همراهی تست",
        description: "شرح کامل همراهی تست برای بررسی رفتار حذف نرم محتوا",
        creatorId: ids.owner,
        status: ReviewStatus.published,
        lifecycleStatus: "active",
        paymentEnabled: true,
      },
    });

    const forbiddenUpload = await saveMediaUpload(
      new File([new Uint8Array([137, 80, 78, 71])], "foreign.png", {
        type: "image/png",
      }),
      {
        kind: "image",
        usage: "cover",
        entityType: "product",
        entityId: ids.productSlug,
      },
      { userId: ids.attacker, uploadedByType: "user" },
    );
    assert.deepEqual(forbiddenUpload, {
      ok: false,
      status: 403,
      error: "اجازه تغییر رسانه محصول دیگری را نداری.",
    });

    const needEdit = await dbUpdateNeed(ids.needSlug, ids.owner, {
      title: "عنوان جدید نیاز",
    });
    assert.equal(needEdit.ok, true);
    assert.equal("pendingReview" in needEdit && needEdit.pendingReview, true);
    assert.equal(
      (await prisma.need.findUniqueOrThrow({ where: { id: need.id } })).title,
      "نیاز تست",
    );

    const productUpdate = await dbAddProductUpdate(ids.productSlug, ids.owner, {
      title: "گزارش",
      description: "این گزارش باید ابتدا توسط ادمین بررسی شود.",
    });
    assert.equal(productUpdate.ok, true);
    assert.equal(
      "pendingReview" in productUpdate && productUpdate.pendingReview,
      true,
    );
    assert.deepEqual(
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } }))
        .metadata,
      { updates: [] },
    );

    const reviewRows = await prisma.adminRecord.findMany({
      where: { entity: "productEditRequests" },
    });
    const reviewedSlugs = reviewRows.map((row) =>
      String((row.data as Record<string, unknown>).contentSlug ?? ""),
    );
    assert.ok(reviewedSlugs.includes(ids.needSlug));
    assert.ok(reviewedSlugs.includes(ids.productSlug));

    assert.deepEqual(await dbDeleteProduct(ids.productSlug, ids.owner), {
      ok: true,
      softDeleted: true,
    });
    assert.deepEqual(await dbDeleteNeed(ids.needSlug, ids.owner), {
      ok: true,
      softDeleted: true,
    });
    assert.deepEqual(await dbDeleteCampaign(ids.campaignSlug, ids.owner), {
      ok: true,
      softDeleted: true,
    });

    assert.equal(
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } }))
        .status,
      ReviewStatus.removed,
    );
    assert.equal(
      (await prisma.need.findUniqueOrThrow({ where: { id: need.id } })).status,
      ReviewStatus.removed,
    );
    const removedCampaign = await prisma.campaign.findUniqueOrThrow({
      where: { id: campaign.id },
    });
    assert.equal(removedCampaign.status, ReviewStatus.removed);
    assert.equal(removedCampaign.lifecycleStatus, "removed");
    assert.equal(removedCampaign.paymentEnabled, false);
  },
);

test(
  "verified email merge transfers owned records and retires the source account",
  { skip: !enabled },
  async () => {
    const { mergeUserAccounts, resolveMergedUserId } =
      await import("@/lib/auth/account-merge");

    await prisma.user.createMany({
      data: [
        {
          id: ids.source,
          email: `source-${suffix}@example.test`,
          emailVerifiedAt: new Date(),
          credit: 120,
        },
        {
          id: ids.target,
          phone: `0912${suffix.replace(/\D/g, "").slice(-7).padStart(7, "0")}`,
          phoneVerifiedAt: new Date(),
          credit: 30,
        },
      ],
    });
    const product = await prisma.product.create({
      data: {
        slug: ids.mergeProductSlug,
        title: "محصول حساب مبدا",
        creatorId: ids.source,
      },
    });
    const ticket = await prisma.supportTicket.create({
      data: {
        userId: ids.source,
        subject: "تست ادغام",
        message: "این تیکت باید منتقل شود.",
      },
    });
    const pendingEdit = await prisma.adminRecord.create({
      data: {
        entity: "productEditRequests",
        recordId: `merge-edit-${suffix}`,
        status: "submitted",
        data: {
          contentType: "product",
          contentSlug: ids.mergeProductSlug,
          ownerUserId: ids.source,
          proposedFields: { title: "عنوان پس از ادغام" },
        },
      },
    });
    const verifiedEmail = `source-${suffix}@example.test`;

    const merged = await mergeUserAccounts({
      sourceUserId: ids.source,
      targetUserId: ids.target,
      verifiedEmail,
    });
    assert.equal(merged.id, ids.target);
    assert.equal(merged.email, verifiedEmail);
    assert.ok(merged.emailVerifiedAt);
    assert.equal(merged.credit, 150);

    const source = await prisma.user.findUniqueOrThrow({
      where: { id: ids.source },
    });
    assert.equal(source.status, "merged");
    assert.equal(source.mergedIntoUserId, ids.target);
    assert.equal(source.email, null);
    assert.equal(
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } }))
        .creatorId,
      ids.target,
    );
    assert.equal(
      (
        await prisma.supportTicket.findUniqueOrThrow({
          where: { id: ticket.id },
        })
      ).userId,
      ids.target,
    );
    const transferredEdit = await prisma.adminRecord.findUniqueOrThrow({
      where: { id: pendingEdit.id },
    });
    assert.equal(
      (transferredEdit.data as { ownerUserId?: string }).ownerUserId,
      ids.target,
    );
    assert.equal(await resolveMergedUserId(ids.source), ids.target);
  },
);
