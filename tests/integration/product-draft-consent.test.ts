import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED, PRODUCT_DRAFT_PUBLICATION_REQUESTED } from "@/lib/notifications/catalog";
import { buildNotificationCopy } from "@/lib/notifications/templates";
import { PRODUCT_PRIMARY_CATEGORIES } from "@/lib/products/submission-policy";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const products: string[] = [];
const users: string[] = [];
const admins: string[] = [];
const adminRecipientPolicyKey = `admin-recipients:${ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED}`;
let db: typeof import("@/lib/db/prisma").prisma;

async function user() {
  const account = await db.user.create({
    data: { email: randomUUID() + "@example.test", emailVerifiedAt: new Date(), profileCompleted: true },
  });
  users.push(account.id);
  return account;
}

after(async () => {
  if (!db) return;
  await db.adminRecord.deleteMany({ where: { entity: "productDraftApproval", recordId: { in: products } } });
  await db.notificationEvent.deleteMany({ where: { entityType: "product", entityId: { in: products } } });
  await db.notificationPolicy.deleteMany({ where: { key: adminRecipientPolicyKey } });
  await db.adminUser.deleteMany({ where: { id: { in: admins } } });
  await db.product.deleteMany({ where: { id: { in: products } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
});

test("draft consent, admin email, and publication require the current owner's explicit permission", { skip: !enabled }, async (t) => {
  ({ prisma: db } = await import("@/lib/db/prisma"));
  const { approveAdminProductDraft, decideAdminProductLaunch, getAdminProduct, updateAdminProduct } = await import("@/lib/admin/product-management");
  const { getDraftPublicationForOwner, readDraftPublicationRequest, respondToDraftPublication } = await import("@/lib/products/draft-publication");
  const { dbGetProductBySlug } = await import("@/lib/data/products");
  const { drainNotificationDispatch } = await import("@/lib/notifications/worker");

  const createReviewer = async () => {
    const reviewer = await db.adminUser.create({ data: {
      name: "Test reviewer", email: `${randomUUID()}@example.test`, passwordHash: "test-only",
      role: "test_reviewer", permissions: ["products.view", "products.approve"],
    } });
    admins.push(reviewer.id);
    return reviewer;
  };
  const [reviewer, revokedReviewer] = await Promise.all([createReviewer(), createReviewer()]);
  await db.notificationPolicy.create({ data: {
    key: adminRecipientPolicyKey, eventType: adminRecipientPolicyKey, channel: "control",
    settings: { adminRecipientIds: [reviewer.id, revokedReviewer.id] },
  } });
  const emailEnv = {
    RESEND_API_KEY: "test-only",
    NOTIFICATION_EMAIL_FROM: "test@ravaaj.ir",
    NOTIFICATION_EMAIL_ENABLED: "true",
  };
  const originalEmailEnv = Object.entries(emailEnv).map(([key, value]) => {
    const original = process.env[key];
    process.env[key] = value;
    return { key, original };
  });
  t.after(() => {
    for (const { key, original } of originalEmailEnv) {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    }
  });
  const sentEmails: { to: string[]; subject: string; html: string }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.resend.com/emails");
    sentEmails.push(JSON.parse(String(options.body)));
    return Response.json({ id: "mock-email-delivery" });
  });

  const owner = await user();
  const outsider = await user();
  const product = await db.product.create({
    data: {
      slug: "draft-consent-" + randomUUID(), title: "پیش‌نویس مصنوعی",
      tagline: "توضیح کوتاه محصول آزمایشی",
      description: "متن نمونه برای بررسی اجازه انتشار همین نسخه از محصول",
      kind: "website", category: PRODUCT_PRIMARY_CATEGORIES[0], stage: "آماده عرضه",
      status: "draft", demoUrl: "https://example.com/product",
      coverImage: "https://store.public.blob.vercel-storage.com/cover.webp",
      gallery: [{ src: "https://store.public.blob.vercel-storage.com/gallery.webp", type: "image" }],
      creatorId: owner.id, createdByUserId: owner.id, metadata: { publishMode: "draft", _userCreated: true },
    },
  });
  products.push(product.id);
  const consentEvent = { entityId: product.id, type: ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED };
  const context = { actorEmail: "draft-consent-test@example.test" };
  let version = product.updatedAt.toISOString();

  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, version)).ok, false);
  assert.equal((await updateAdminProduct(product.id, { status: "approved" }, context)).ok, false);
  const approvals = await Promise.all([
    approveAdminProductDraft(product.id, version, context),
    approveAdminProductDraft(product.id, version, context),
  ]);
  for (const result of approvals) assert.ok(result.ok, result.ok ? undefined : result.error);
  assert.equal(await db.notificationEvent.count({ where: { entityId: product.id, type: PRODUCT_DRAFT_PUBLICATION_REQUESTED } }), 1);
  const initial = await readDraftPublicationRequest(db, product.id);
  assert.ok(initial);
  assert.equal(initial.state, "pending");
  assert.equal((await getAdminProduct(product.id))?.status, "draft");
  assert.equal(await dbGetProductBySlug(product.slug), undefined);

  const email = await db.notificationDelivery.findFirstOrThrow({
    where: { channel: "email", event: { entityId: product.id, type: PRODUCT_DRAFT_PUBLICATION_REQUESTED } },
    include: { event: true },
  });
  assert.equal(email.userId, owner.id);
  const consentCopy = buildNotificationCopy(email.event.type, email.event.payload as Record<string, unknown>, "USER");
  assert.equal(consentCopy.title, `«${product.title}» را در رواج منتشر کنیم؟`);
  assert.equal(consentCopy.ctaLabel, "دیدن پیش‌نویس و ثبت پاسخ");
  assert.match(consentCopy.targetHref, /\/publication-consent\?/);
  assert.equal(await getDraftPublicationForOwner(product.slug, initial.requestId, outsider.id), null);
  assert.equal((await respondToDraftPublication(product.slug, initial.requestId, outsider.id, "allowed")).ok, false);
  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, version)).ok, false);
  assert.equal((await respondToDraftPublication(product.slug, initial.requestId, owner.id, "declined")).ok, true);
  assert.equal((await respondToDraftPublication(product.slug, initial.requestId, owner.id, "allowed")).ok, false);
  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, version)).ok, false);
  assert.equal(await db.notificationEvent.count({ where: consentEvent }), 0);

  const revised = await db.product.update({ where: { id: product.id }, data: {
    title: "نسخهٔ تازهٔ پیش‌نویس", updatedAt: new Date(product.updatedAt.getTime() + 1000),
  } });
  version = revised.updatedAt.toISOString();
  assert.equal((await respondToDraftPublication(product.slug, initial.requestId, owner.id, "allowed")).ok, false);
  assert.equal((await approveAdminProductDraft(product.id, version, context)).ok, true);
  const current = await readDraftPublicationRequest(db, product.id);
  assert.ok(current && current.requestId !== initial.requestId);
  const responses = await Promise.all([
    respondToDraftPublication(product.slug, current.requestId, owner.id, "allowed"),
    respondToDraftPublication(product.slug, current.requestId, owner.id, "allowed"),
  ]);
  assert.ok(responses.every((response) => response.ok));
  assert.equal(responses.filter((response) => response.ok && response.adminNotificationQueued).length, 1);
  assert.equal(await db.notificationEvent.count({ where: consentEvent }), 1);
  assert.equal(await db.notificationDelivery.count({ where: { channel: "email", event: consentEvent } }), 2);
  await db.adminUser.update({ where: { id: revokedReviewer.id }, data: { permissions: ["products.view"] } });
  await drainNotificationDispatch({ maxJobs: 20, runtimeMs: 8_000 });
  const adminEmails = sentEmails.filter((mail) => mail.to.includes(reviewer.email) || mail.to.includes(revokedReviewer.email));
  assert.equal(adminEmails.length, 1);
  assert.deepEqual(adminEmails[0].to, [reviewer.email]);
  assert.equal(adminEmails[0].subject, `مالک «${revised.title}» اجازهٔ انتشار داد`);
  assert.ok(adminEmails[0].html.includes(`/admin/products/${encodeURIComponent(product.id)}`));
  const revokedDelivery = await db.notificationDelivery.findFirstOrThrow({
    where: { adminId: revokedReviewer.id, channel: "email", event: consentEvent },
  });
  assert.equal(revokedDelivery.skipReason, "access_revoked");
  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, initial.version)).ok, false);
  assert.equal(await dbGetProductBySlug(product.slug), undefined);
  const publicationEvent = { entityId: product.id, type: "content.product.published" };
  assert.equal(await db.notificationEvent.count({ where: publicationEvent }), 0);
  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, version)).ok, true);
  assert.ok(await dbGetProductBySlug(product.slug));
  const publishedEmail = await db.notificationDelivery.findFirstOrThrow({
    where: { channel: "email", userId: owner.id, event: publicationEvent },
    include: { event: true },
  });
  const publicCopy = buildNotificationCopy(publishedEmail.event.type, publishedEmail.event.payload as Record<string, unknown>, "USER");
  assert.equal(publicCopy.title, `«${revised.title}» در رواج منتشر شد`);
  assert.equal(publicCopy.ctaLabel, "دیدن صفحهٔ محصول");
  assert.equal(publicCopy.targetHref, `/products/${encodeURIComponent(product.slug)}`);
  assert.equal((await decideAdminProductLaunch(product.id, "immediate", context, version)).ok, false);
  assert.equal(await db.notificationEvent.count({ where: publicationEvent }), 1);
});

test("only an active organization owner can grant consent on behalf of the organization", { skip: !enabled }, async () => {
  ({ prisma: db } = await import("@/lib/db/prisma"));
  const { findDraftPublicationOwner } = await import("@/lib/products/draft-publication");
  const editor = await user();
  const owner = await user();
  const workspace = await db.workspace.create({ data: {
    slug: "draft-consent-org-" + randomUUID(), displayName: "هویت آزمایشی", type: "organization",
    createdByUserId: owner.id, members: { create: [
      { userId: owner.id, role: "owner" }, { userId: editor.id, role: "content" },
    ] },
  } });
  try {
    const ownership = { creatorId: editor.id, ownerWorkspaceId: workspace.id };
    assert.equal((await findDraftPublicationOwner(db, ownership))?.id, owner.id);
    assert.equal(await findDraftPublicationOwner(db, ownership, editor.id), null);
  } finally {
    await db.workspace.delete({ where: { id: workspace.id } });
  }
});
