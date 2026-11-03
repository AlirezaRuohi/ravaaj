import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const ids = {
  owner: `test-owner-${suffix}`,
  attacker: `test-attacker-${suffix}`,
  source: `test-source-${suffix}`,
  target: `test-target-${suffix}`,
  sessionUser: `test-session-user-${suffix}`,
  productSlug: `test-product-${suffix}`,
  needSlug: `test-need-${suffix}`,
  campaignSlug: `test-campaign-${suffix}`,
  mergeProductSlug: `test-merge-product-${suffix}`,
  adminOne: `test-admin-one-${suffix}`,
  adminTwo: `test-admin-two-${suffix}`,
  gateway: `test-gateway-${suffix}`,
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
        { data: { path: ["targetId"], string_contains: suffix } },
      ],
    },
  });
  await prisma.supportTicket.deleteMany({
    where: {
      userId: { in: [ids.owner, ids.attacker, ids.source, ids.target, ids.sessionUser] },
    },
  });
  await prisma.launchReminder.deleteMany({
    where: {
      OR: [
        { id: { contains: suffix } },
        { userId: { in: [ids.owner, ids.attacker, ids.source, ids.target, ids.sessionUser] } },
      ],
    },
  });
  await prisma.contactMessage.deleteMany({
    where: {
      OR: [
        { id: { contains: suffix } },
        { userId: { in: [ids.owner, ids.attacker, ids.source, ids.target, ids.sessionUser] } },
      ],
    },
  });
  await prisma.campaign.deleteMany({
    where: { slug: { in: [ids.campaignSlug] } },
  });
  await prisma.need.deleteMany({ where: { slug: { in: [ids.needSlug] } } });
  await prisma.product.deleteMany({
    where: { slug: { in: [ids.productSlug, ids.mergeProductSlug] } },
  });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL app.wallet_ledger_maintenance = 'on'");
    const testUserIds = [ids.owner, ids.attacker, ids.source, ids.target, ids.sessionUser];
    await tx.walletReservation.deleteMany({ where: { userId: { in: testUserIds } } });
    await tx.walletTransaction.deleteMany({ where: { userId: { in: testUserIds } } });
    await tx.walletAccount.deleteMany({ where: { userId: { in: testUserIds } } });
    await tx.user.deleteMany({ where: { id: { in: testUserIds } } });
  });
  await prisma.adminAuditLog.deleteMany({
    where: { actorAdminId: { in: [ids.adminOne, ids.adminTwo] } },
  });
  await prisma.adminUser.deleteMany({
    where: { id: { in: [ids.adminOne, ids.adminTwo] } },
  });
  await prisma.paymentGateway.deleteMany({ where: { id: ids.gateway } });
  await redis.del(
    `user-merge:${ids.source}`,
    `user-session-version:${ids.source}`,
    `user-session-version:${ids.target}`,
    `user-session-version:${ids.sessionUser}`,
    `user-sessions:${ids.source}`,
    `user-sessions:${ids.target}`,
    `user-sessions:${ids.sessionUser}`,
  );
  await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
});

test(
  "published edits are reviewed and public deletes are soft",
  { skip: !enabled },
  async () => {
    const { ReviewStatus } = await import("@prisma/client");
    const { dbAddProductUpdate, dbApplyApprovedProductEdit, dbDeleteProduct, dbUpdateProduct } =
      await import("@/lib/data/products");
    const { dbDeleteNeed, dbUpdateNeed } = await import("@/lib/data/needs");
    const { dbDeleteCampaign, dbMutateCampaignSubcontent } = await import("@/lib/data/campaigns");
    const { queueOrApplyNeedConnection } = await import("@/lib/data/need-connections");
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
      new File(
        [
          new Uint8Array([
            137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0,
            0, 1, 0, 0, 0, 1, 8, 4, 0, 0, 0, 181, 28, 12, 2, 0, 0, 0, 11, 73,
            68, 65, 84, 120, 218, 99, 100, 248, 15, 0, 1, 5, 1, 1, 39, 24, 227, 102,
            0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
          ]),
        ],
        "foreign.png",
        { type: "image/png" },
      ),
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
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).metadata,
      { updates: [] },
    );

    const queuedProductEdit = await dbUpdateProduct(ids.productSlug, ids.owner, {
      price: "۲۵۰ هزار تومان",
      priceNote: "پرداخت در وب‌سایت سازنده انجام می‌شود.",
      purchaseUrl: "https://example.com/buy",
    });
    assert.equal(queuedProductEdit.ok, true);
    assert.equal("pendingReview" in queuedProductEdit && queuedProductEdit.pendingReview, true);
    assert.equal(
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).priceLabel,
      null,
    );

    const approvedProductEdit = await dbApplyApprovedProductEdit({
      productSlug: ids.productSlug,
      ownerUserId: ids.owner,
      proposedFields: {
        price: "۲۵۰ هزار تومان",
        priceNote: "پرداخت در وب‌سایت سازنده انجام می‌شود.",
        purchaseUrl: "https://example.com/buy",
      },
    });
    assert.equal(approvedProductEdit.ok, true);
    const productAfterApprovedEdit = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    assert.equal(productAfterApprovedEdit.priceLabel, "۲۵۰ هزار تومان");
    assert.equal(productAfterApprovedEdit.priceNote, "پرداخت در وب‌سایت سازنده انجام می‌شود.");
    assert.equal(
      String((productAfterApprovedEdit.contact as Record<string, unknown>).purchaseUrl),
      "https://example.com/buy",
    );

    const campaignUpdate = await dbMutateCampaignSubcontent(ids.campaignSlug, ids.owner, {
      operation: "update.add",
      item: { title: "گزارش همراهی", body: "این گزارش باید ابتدا بررسی شود." },
    });
    assert.equal(campaignUpdate.ok, true);
    assert.equal("pendingReview" in campaignUpdate && campaignUpdate.pendingReview, true);
    assert.equal(await prisma.campaignUpdate.count({ where: { campaignId: campaign.id } }), 0);

    const discussionSettings = await dbMutateCampaignSubcontent(
      ids.campaignSlug,
      ids.owner,
      { operation: "discussion-settings.update", closed: true },
    );
    assert.equal(discussionSettings.ok, true);
    assert.equal(
      "pendingReview" in discussionSettings && discussionSettings.pendingReview,
      true,
    );
    assert.equal(
      (await prisma.campaign.findUniqueOrThrow({ where: { id: campaign.id } })).discussionsClosed,
      false,
    );

    const forbiddenConnection = await queueOrApplyNeedConnection(ids.needSlug, {
      operation: "connect",
      kind: "product",
      entitySlug: ids.productSlug,
      requestedByUserId: ids.attacker,
    });
    assert.equal(forbiddenConnection.ok, false);
    assert.equal(forbiddenConnection.status, 403);

    const queuedConnection = await queueOrApplyNeedConnection(ids.needSlug, {
      operation: "connect",
      kind: "product",
      entitySlug: ids.productSlug,
      requestedByUserId: ids.owner,
    });
    assert.equal(queuedConnection.ok, true);
    assert.equal("pendingReview" in queuedConnection && queuedConnection.pendingReview, true);
    const productAfterQueuedConnection = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { metadata: true },
    });
    assert.equal(
      String(
        (productAfterQueuedConnection.metadata as Record<string, unknown> | null)?.needSlug ?? "",
      ),
      "",
    );

    const reviewRows = await prisma.adminRecord.findMany({
      where: { entity: "productEditRequests" },
    });
    const reviewedSlugs = reviewRows.map((row) => {
      const data = row.data as Record<string, unknown>;
      return String(data.contentSlug ?? data.productSlug ?? "");
    });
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
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).status,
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
    assert.equal(removedCampaign.lifecycleStatus, "archived");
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
        },
        {
          id: ids.target,
          phone: `0912${suffix.replace(/\D/g, "").slice(-7).padStart(7, "0")}`,
          phoneVerifiedAt: new Date(),
        },
      ],
    });
    const { WalletBucket } = await import("@prisma/client");
    const { creditWallet, getWalletSnapshot } = await import("@/lib/wallet/service");
    await prisma.$transaction(async (tx) => {
      await creditWallet(tx, {
        userId: ids.source,
        bucket: WalletBucket.bonus,
        amount: 120,
        type: "test_funding",
        idempotencyKey: `content-merge-source:${suffix}`,
      });
      await creditWallet(tx, {
        userId: ids.target,
        bucket: WalletBucket.bonus,
        amount: 30,
        type: "test_funding",
        idempotencyKey: `content-merge-target:${suffix}`,
      });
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
    const reminder = await prisma.launchReminder.create({
      data: {
        id: `merge-reminder-${suffix}`,
        launchKey: ids.mergeProductSlug,
        phone: `0999${suffix.replace(/\D/g, "").slice(-7).padStart(7, "0")}`,
        userId: ids.source,
        status: "active",
      },
    });
    const contactMessage = await prisma.contactMessage.create({
      data: {
        id: `merge-contact-${suffix}`,
        userId: ids.source,
        name: "کاربر مبدأ",
        contact: `source-${suffix}@example.test`,
        subject: "تست ادغام",
        message: "این پیام تماس باید منتقل شود.",
      },
    });
    await prisma.reaction.createMany({
      data: [
        { productId: product.id, userId: ids.source, reactionType: "useful" },
        { productId: product.id, userId: ids.target, reactionType: "love" },
      ],
    });
    await prisma.paymentGateway.create({
      data: {
        id: ids.gateway,
        key: `gateway-${suffix}`,
        displayName: "درگاه تست ادغام",
        active: true,
      },
    });
    await prisma.paymentGatewayAccess.create({
      data: { gatewayId: ids.gateway, userId: ids.source },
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
    const { linkVerifiedEmail, linkVerifiedPhone } = await import("@/lib/auth/account-merge");

    await assert.rejects(() => linkVerifiedEmail(ids.target, verifiedEmail), /ACCOUNT_CONTACT_IN_USE/);
    await assert.rejects(() => linkVerifiedPhone(ids.source, `0912${suffix.replace(/\D/g, "").slice(-7).padStart(7, "0")}`), /ACCOUNT_CONTACT_IN_USE/);
    const [sourceBeforeMerge, targetBeforeMerge] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: ids.source } }),
      prisma.user.findUniqueOrThrow({ where: { id: ids.target } }),
    ]);
    assert.equal(sourceBeforeMerge.status, "active");
    assert.equal(targetBeforeMerge.status, "active");
    assert.equal(sourceBeforeMerge.email, verifiedEmail);
    assert.equal(targetBeforeMerge.email, null);
    assert.equal((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).creatorId, ids.source);

    await assert.rejects(() => mergeUserAccounts({
      sourceUserId: ids.source,
      targetUserId: ids.target,
      verifiedEmail,
    }), /ACCOUNT_MERGE_REQUIRES_ADMIN_REVIEW/);

    const mergeApprovalTicket = await prisma.supportTicket.create({
      data: {
        userId: ids.target,
        subject: "درخواست بررسی ادغام",
        category: "account_merge",
        status: "open",
        message: `درخواست مستند بررسی انتقال از ${ids.source} به ${ids.target}`,
      },
    });
    const merged = await mergeUserAccounts({
      sourceUserId: ids.source,
      targetUserId: ids.target,
      verifiedEmail,
      adminOverride: {
        supportTicketId: mergeApprovalTicket.id,
        reason: "Documented test-only support approval for legacy account recovery",
        approvedByAdminId: "integration-admin",
        approvedByEmail: "integration-admin@example.test",
      },
    });
    assert.equal(merged.id, ids.target);
    assert.equal(merged.email, verifiedEmail);
    assert.ok(merged.emailVerifiedAt);
    assert.equal(merged.credit, 0);
    assert.equal((await getWalletSnapshot(ids.target)).bonusBalance, 150);

    const source = await prisma.user.findUniqueOrThrow({
      where: { id: ids.source },
    });
    assert.equal(source.status, "merged");
    assert.equal(source.mergedIntoUserId, ids.target);
    assert.equal(source.email, null);
    assert.equal(
      (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).creatorId,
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
    assert.equal(
      (await prisma.launchReminder.findUniqueOrThrow({ where: { id: reminder.id } })).userId,
      ids.target,
    );
    assert.equal(
      (await prisma.contactMessage.findUniqueOrThrow({ where: { id: contactMessage.id } })).userId,
      ids.target,
    );
    const transferredEdit = await prisma.adminRecord.findUniqueOrThrow({
      where: { id: pendingEdit.id },
    });
    assert.equal(
      (transferredEdit.data as { ownerUserId?: string }).ownerUserId,
      ids.target,
    );
    assert.equal(
      await prisma.reaction.count({ where: { productId: product.id, userId: ids.target } }),
      1,
    );
    assert.equal(
      await prisma.paymentGatewayAccess.count({
        where: { gatewayId: ids.gateway, userId: ids.target },
      }),
      1,
    );
    assert.equal(
      await prisma.paymentGatewayAccess.count({
        where: { gatewayId: ids.gateway, userId: ids.source },
      }),
      0,
    );
    assert.equal(await resolveMergedUserId(ids.source), ids.target);
  },
);


test(
  "second approval requires a different authorized admin and session revocation advances the version",
  { skip: !enabled },
  async () => {
    const { createApprovalRequest, claimApprovalRequest, completeApprovalRequest } =
      await import("@/lib/admin/approval-service");
    const { revokeUserSessions } = await import("@/lib/auth/session");

    await prisma.adminUser.createMany({
      data: [
        {
          id: ids.adminOne,
          email: `admin-one-${suffix}@example.test`,
          passwordHash: "test",
          name: "Admin One",
          role: "super_admin",
          permissions: ["settlements.pay"],
        },
        {
          id: ids.adminTwo,
          email: `admin-two-${suffix}@example.test`,
          passwordHash: "test",
          name: "Admin Two",
          role: "super_admin",
          permissions: ["settlements.pay"],
        },
      ],
    });
    const requester = {
      adminId: ids.adminOne,
      email: `admin-one-${suffix}@example.test`,
      role: "super_admin",
      permissions: ["settlements.pay"],
    };
    const approver = {
      adminId: ids.adminTwo,
      email: `admin-two-${suffix}@example.test`,
      role: "super_admin",
      permissions: ["settlements.pay"],
    };
    const approval = await createApprovalRequest({
      actionKind: "campaign.settlement_process",
      targetEntity: "settlements",
      targetId: `settlement-${suffix}`,
      actionType: "settlement_settled",
      payload: { id: `settlement-${suffix}`, status: "settled" },
      requiredPermissions: ["settlements.pay"],
      requestedByAdminId: requester.adminId,
      requestedByEmail: requester.email,
    });
    const duplicateApprovals = await Promise.all([
      createApprovalRequest({
        actionKind: "campaign.settlement_process",
        targetEntity: "settlements",
        targetId: `settlement-${suffix}`,
        actionType: "settlement_settled",
        payload: { id: `settlement-${suffix}`, status: "settled" },
        requiredPermissions: ["settlements.pay"],
        requestedByAdminId: requester.adminId,
        requestedByEmail: requester.email,
      }),
      createApprovalRequest({
        actionKind: "campaign.settlement_process",
        targetEntity: "settlements",
        targetId: `settlement-${suffix}`,
        actionType: "settlement_settled",
        payload: { id: `settlement-${suffix}`, status: "settled" },
        requiredPermissions: ["settlements.pay"],
        requestedByAdminId: requester.adminId,
        requestedByEmail: requester.email,
      }),
    ]);
    assert.ok(duplicateApprovals.every((item) => item.id === approval.id));
    assert.equal(
      await prisma.adminRecord.count({
        where: {
          entity: "approvals",
          status: { in: ["pending", "executing"] },
          data: { path: ["targetId"], equals: `settlement-${suffix}` },
        },
      }),
      1,
    );

    const conflictingApproval = await createApprovalRequest({
      actionKind: "campaign.settlement_process",
      targetEntity: "settlements",
      targetId: `settlement-${suffix}`,
      actionType: "settlement_settled",
      payload: {
        id: `settlement-${suffix}`,
        status: "settled",
        reference: `REF-${suffix}`,
      },
      requiredPermissions: ["settlements.pay"],
      requestedByAdminId: requester.adminId,
      requestedByEmail: requester.email,
    });
    assert.notEqual(conflictingApproval.id, approval.id);

    const selfClaim = await claimApprovalRequest({ id: approval.id, approver: requester });
    assert.equal(selfClaim.ok, false);
    assert.equal(selfClaim.status, 403);
    const claimed = await claimApprovalRequest({ id: approval.id, approver });
    assert.equal(claimed.ok, true);
    if (!claimed.ok) throw new Error("approval claim failed");
    const completed = await completeApprovalRequest({
      rowId: claimed.rowId,
      approval: claimed.approval,
      result: { ok: true },
    });
    assert.equal(completed.status, "executed");
    const staleSibling = await prisma.adminRecord.findUniqueOrThrow({
      where: {
        entity_recordId: { entity: "approvals", recordId: conflictingApproval.id },
      },
    });
    assert.equal(staleSibling.status, "expired");
    assert.equal((staleSibling.data as { status?: string }).status, "expired");

    await prisma.user.create({
      data: {
        id: ids.sessionUser,
        phone: `0990${suffix.replace(/\D/g, "").slice(-7).padStart(7, "8")}`,
        phoneVerifiedAt: new Date(),
      },
    });
    const sourceSession = `integration-session-${suffix}`;
    await redis
      .pipeline()
      .set(
        `sess:${sourceSession}`,
        JSON.stringify({ userId: ids.sessionUser, sessionVersion: "0" }),
        "EX",
        600,
      )
      .sadd(`user-sessions:${ids.sessionUser}`, sourceSession)
      .exec();
    await revokeUserSessions(ids.sessionUser);
    assert.equal(await redis.exists(`sess:${sourceSession}`), 0);
    assert.ok(Number(await redis.get(`user-session-version:${ids.sessionUser}`)) >= 1);
  },
);
