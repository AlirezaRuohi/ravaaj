import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userId = `analytics-phase5-user-${suffix}`;
const productSlug = `analytics-phase5-product-${suffix}`;

let prisma: typeof import("@/lib/db/prisma").prisma;

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.product.deleteMany({ where: { slug: productSlug } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

async function fixture() {
  const { ReviewStatus } = await import("@prisma/client");
  await prisma.user.upsert({ where: { id: userId }, update: {}, create: { id: userId } });
  return prisma.product.upsert({
    where: { slug: productSlug },
    update: {},
    create: {
      slug: productSlug,
      title: "محصول تست فاز پنج",
      creatorId: userId,
      status: ReviewStatus.published,
    },
  });
}

test("duplicate product eventId is rejected by PostgreSQL uniqueness", { skip: !enabled }, async () => {
  const product = await fixture();
  const eventId = randomUUID();
  const data = {
    eventId,
    schemaVersion: 1,
    productId: product.id,
    eventType: "view_product",
    occurredAt: new Date(),
    qualityStatus: "accepted",
    anonymousId: randomUUID(),
    sessionId: randomUUID(),
  };
  await prisma.productAnalyticsEvent.create({ data });
  await assert.rejects(
    () => prisma.productAnalyticsEvent.create({ data: { ...data, id: undefined } }),
    (error: unknown) => Boolean(
      error &&
      typeof error === "object" &&
      "code" in error &&
      String((error as { code?: unknown }).code) === "P2002"
    ),
  );
});

test("concurrent desired-state commands serialize to one active row and one history add", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const firstRequest = randomUUID();
  const secondRequest = randomUUID();

  const results = await Promise.all([
    setEntityInteractionState(userId, "product", productSlug, "follow", true, firstRequest),
    setEntityInteractionState(userId, "product", productSlug, "follow", true, secondRequest),
  ]);

  assert.ok(results.every((item) => item.active));
  assert.equal(
    await prisma.entityInteraction.count({ where: { productId: product.id, userId, type: "follow" } }),
    1,
  );
  assert.equal(
    await prisma.productInteractionEvent.count({
      where: { productId: product.id, userId, interactionType: "follow", transition: "added" },
    }),
    1,
  );
});

test("product discussion ownership is scoped by product slug", { skip: !enabled }, async () => {
  const product = await fixture();
  const otherSlug = `${productSlug}-other`;
  const other = await prisma.product.create({
    data: {
      slug: otherSlug,
      title: "محصول دیگر تست فاز پنج",
      creatorId: userId,
      status: "published",
    },
  });
  try {
    const discussion = await prisma.discussion.create({
      data: {
        productId: product.id,
        userId,
        question: "گفت‌وگوی تست مالکیت مسیر",
        moderationStatus: "published",
      },
    });
    const { dbProductDiscussionMatches } = await import("@/lib/data/products");
    assert.equal(await dbProductDiscussionMatches(productSlug, discussion.id), true);
    assert.equal(await dbProductDiscussionMatches(otherSlug, discussion.id), false);
  } finally {
    await prisma.product.delete({ where: { id: other.id } });
  }
});

test("old request retry cannot mutate a newer desired state", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const addRequest = randomUUID();
  const removeRequest = randomUUID();

  await setEntityInteractionState(userId, "product", productSlug, "save", true, addRequest);
  await setEntityInteractionState(userId, "product", productSlug, "save", false, removeRequest);
  const receipt = await setEntityInteractionState(userId, "product", productSlug, "save", true, addRequest);

  assert.equal(receipt.duplicate, true);
  assert.equal(
    await prisma.entityInteraction.count({ where: { productId: product.id, userId, type: "save" } }),
    0,
  );
  assert.deepEqual(
    (
      await prisma.productInteractionEvent.findMany({
        where: { productId: product.id, userId, interactionType: "save" },
        orderBy: { occurredAt: "asc" },
        select: { transition: true },
      })
    ).map((row) => row.transition),
    ["added", "removed"],
  );
});
