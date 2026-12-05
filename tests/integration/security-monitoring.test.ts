import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { securityRequestContext } from "@/lib/observability/security-policy";

const runDb = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = randomUUID();
const userIds = [0, 1, 2, 3].map((index) => `monitoring-${index}-${suffix}`);
const productIds = [0, 1].map((index) => `monitoring-product-${index}-${suffix}`);
const audit = { actorEmail: `monitoring-${suffix}@example.invalid` };
let prisma: typeof import("@/lib/db/prisma").prisma;

before(async () => {
  if (!runDb) return;
  ({ prisma } = await import("@/lib/db/prisma"));
  await prisma.user.createMany({ data: userIds.map((id, index) => ({
    id, ...(index === 3 ? { createdAt: new Date(Date.now() - 25 * 60 * 60_000) } : {}),
  })) });
  await prisma.product.createMany({ data: productIds.map((id) => ({ id, slug: id, title: id })) });
});

after(async () => {
  if (!runDb || !prisma) return;
  await prisma.adminRecord.deleteMany({
    where: { OR: [
      { entity: "securityActivity", recordId: suffix },
      { entity: "productVoteBurst", data: { path: ["productId"], equals: productIds[0] } },
    ] },
  });
  await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

test("recognizes a Railway edge IP and ignores forwarded, invalid and non-Railway addresses", () => {
  const request = new Request("https://example.invalid/api/auth/verify-otp?code=private", {
    headers: {
      "x-real-ip": "2001:db8::1",
      "x-forwarded-for": "203.0.113.20",
      "x-railway-request-id": "railway_request-id",
    },
  });
  assert.deepEqual(securityRequestContext(request, true), { requestId: "railway_request-id", ipAddress: "2001:db8::1" });
  assert.equal(securityRequestContext(request, false).ipAddress, null);
  request.headers.set("x-real-ip", "203.0.113.20, 203.0.113.21");
  assert.equal(securityRequestContext(request, true).ipAddress, null);
  request.headers.delete("x-railway-request-id");
  request.headers.set("x-real-ip", "203.0.113.20");
  assert.equal(securityRequestContext(request, true).ipAddress, null);
});

test("logs remain traceable without returning IP to a monitoring-only admin", { skip: !runDb }, async () => {
  const { readSecurityActivity } = await import("@/lib/admin/monitoring");
  const ipAddress = "2001:db8::25";
  await prisma.adminRecord.create({ data: {
    entity: "securityActivity", recordId: suffix, status: "signup",
    data: { userId: userIds[0], status: 200, path: "/api/auth/verify-otp", method: "POST", ipAddress },
  } });
  const [masked] = await readSecurityActivity(1, false, suffix);
  assert.equal(masked.userId, userIds[0]);
  assert.equal(masked.ipAddress, null);
  assert.equal((await readSecurityActivity(1, false, ipAddress)).length, 0);
  assert.equal((await readSecurityActivity(1, true, suffix))[0].ipAddress, ipAddress);
  assert.equal((await readSecurityActivity(1, true, suffix, { days: 7, kind: "signup" })).length, 1);
  assert.equal((await readSecurityActivity(1, true, suffix, { days: 7, kind: "otp_login" })).length, 0);

  const older = new Date(Date.now() - 2 * 86_400_000);
  await prisma.adminRecord.update({
    where: { entity_recordId: { entity: "securityActivity", recordId: suffix } },
    data: { createdAt: older, updatedAt: older },
  });
  assert.equal((await readSecurityActivity(1, true, suffix, { days: 1 })).length, 0);
  assert.equal((await readSecurityActivity(1, true, suffix, { days: 7 })).length, 1);
});

test("product history can be searched without a user ID and honors its range and type", { skip: !runDb }, async () => {
  const { readProductEvents } = await import("@/lib/admin/monitoring");
  const productId = productIds[1];
  const userId = userIds[0];
  const requestId = randomUUID();
  await prisma.productInteractionEvent.create({ data: {
    eventId: randomUUID(), requestId, productId, userId,
    occurredAt: new Date(Date.now() - 2 * 86_400_000), interactionType: "reaction", transition: "created",
  } });
  const rows = await readProductEvents(1, { days: 7, query: productId, kind: "reaction" });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].userId, userId);
  assert.equal(rows[0].product.id, productId);
  assert.equal((await readProductEvents(1, { days: 7, query: requestId })).length, 1);
  assert.equal((await readProductEvents(1, { days: 1, query: requestId })).length, 0);
  assert.equal((await readProductEvents(1, { days: 7, query: requestId, kind: "vote" })).length, 0);
  assert.equal((await readProductEvents(1, { days: 7, userId: userIds[1], query: requestId })).length, 0);
});

test("a vote burst needs three fresh distinct users and keeps its evidence when reviewed or a vote is removed", { skip: !runDb }, async () => {
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const { checkProductVoteBurst } = await import("@/lib/observability/vote-burst");
  const { reviewVoteAlert } = await import("@/lib/admin/monitoring");
  const { moderateProductEngagement } = await import("@/lib/admin/product-engagement");
  const productId = productIds[0];
  const match = { entity: "productVoteBurst", data: { path: ["productId"], equals: productId } };
  const vote = (index: number, active = true) =>
    setEntityInteractionState(userIds[index], "product", productId, "vote", active, randomUUID());
  await vote(0);
  await vote(1);
  await vote(3);
  await vote(0, false);
  await vote(0);
  await checkProductVoteBurst(productId);
  assert.equal(await prisma.adminRecord.count({ where: match }), 0);

  await vote(2);
  await Promise.all([checkProductVoteBurst(productId), checkProductVoteBurst(productId)]);
  const alerts = await prisma.adminRecord.findMany({ where: match });
  assert.equal(alerts.length, 1);
  const [alert] = alerts;
  assert.equal(alert.status, "open");
  assert.equal((alert.data as { userCount: number }).userCount, 3);
  const active = await prisma.entityInteraction.findFirstOrThrow({ where: { productId, userId: userIds[2], type: "vote" } });
  assert.equal(await moderateProductEngagement(productIds[1], "vote", active.id, "Wrong product", audit), false);
  assert.equal(await moderateProductEngagement(productId, "vote", active.id, "Reviewed vote", audit), true);
  assert.equal(await prisma.entityInteraction.count({ where: { id: active.id } }), 0);
  assert.equal(await prisma.productInteractionEvent.count({ where: { productId, userId: userIds[2], transition: "added" } }), 1);
  assert.equal(await reviewVoteAlert(alert.recordId, "Reviewed activity", audit), true);
  assert.equal(await reviewVoteAlert(alert.recordId, "Already reviewed", audit), false);
  await checkProductVoteBurst(productId);
  assert.equal(await prisma.adminRecord.count({ where: match }), 1);
  assert.equal(await prisma.adminRecord.count({ where: { ...match, status: "reviewed" } }), 1);
});

test("product engagement removal updates public counts and deletes exactly one scoped item with an audit", { skip: !runDb }, async () => {
  const { moderateProductEngagement, readProductEngagement } = await import("@/lib/admin/product-engagement");
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const product = { id: productIds[1], slug: productIds[1] };
  const userId = userIds[0];
  await setEntityInteractionState(userId, "product", product.slug, "save", true);
  await setEntityInteractionState(userId, "product", product.slug, "follow", true);
  await setEntityInteractionState(userId, "product", product.slug, "support", true);
  await prisma.reaction.create({ data: { productId: product.id, userId, reactionType: "helpful" } });
  await prisma.product.update({ where: { id: product.id }, data: { reactionCount: 1 } });
  const discussion = await prisma.discussion.create({ data: { productId: product.id, userId, question: "Moderation fixture" } });
  await prisma.discussionReply.create({ data: { discussionId: discussion.id, userId, text: "Reply" } });
  await prisma.entityInteraction.create({ data: { userId, entityType: "discussion", type: "like", slug: discussion.id } });

  for (const kind of ["save", "follow", "support", "reaction", "discussion_like", "discussion_reply", "discussion"] as const) {
    const [{ id }] = (await readProductEngagement(product, kind, 1)).items;
    assert.equal(await moderateProductEngagement(product.id, kind, id, "Synthetic moderation reason", audit), true);
    assert.equal((await readProductEngagement(product, kind, 1)).items.length, 0);
    assert.equal(await moderateProductEngagement(product.id, kind, id, "Already removed", audit), false);
  }

  const counts = await prisma.product.findUniqueOrThrow({
    where: { id: product.id }, select: { saveCount: true, followCount: true, reactionCount: true },
  });
  assert.deepEqual(counts, { saveCount: 0, followCount: 0, reactionCount: 0 });
  assert.equal(await prisma.adminAuditLog.count({
    where: { actorEmail: audit.actorEmail, targetId: product.id, actionType: "product_engagement_removed" },
  }), 7);
});
