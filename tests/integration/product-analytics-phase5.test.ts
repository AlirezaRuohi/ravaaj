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


test("follow lifecycle keeps two adds, one removal and one active row", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");

  await prisma.entityInteraction.deleteMany({
    where: { productId: product.id, userId, type: "follow" },
  });
  await prisma.productInteractionEvent.deleteMany({
    where: { productId: product.id, userId, interactionType: "follow" },
  });

  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());
  await setEntityInteractionState(userId, "product", productSlug, "follow", false, randomUUID());
  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());

  assert.equal(
    await prisma.entityInteraction.count({
      where: { productId: product.id, userId, type: "follow" },
    }),
    1,
  );
  assert.deepEqual(
    (
      await prisma.productInteractionEvent.findMany({
        where: { productId: product.id, userId, interactionType: "follow" },
        orderBy: { occurredAt: "asc" },
        select: { transition: true },
      })
    ).map((row) => row.transition),
    ["added", "removed", "added"],
  );
});

test("concurrent product reactions create one active reaction and one history row", { skip: !enabled }, async () => {
  const product = await fixture();
  const { dbAddReaction } = await import("@/lib/data/products");

  await prisma.reaction.deleteMany({ where: { productId: product.id, userId } });
  await prisma.productInteractionEvent.deleteMany({
    where: { productId: product.id, userId, interactionType: "reaction" },
  });
  await prisma.product.update({ where: { id: product.id }, data: { reactionCount: 0 } });

  const [first, second] = await Promise.all([
    dbAddReaction(productSlug, "interesting", userId, { requestId: randomUUID() }),
    dbAddReaction(productSlug, "want", userId, { requestId: randomUUID() }),
  ]);

  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(await prisma.reaction.count({ where: { productId: product.id, userId } }), 1);
  assert.equal(
    await prisma.productInteractionEvent.count({
      where: { productId: product.id, userId, interactionType: "reaction", transition: "created" },
    }),
    1,
  );
  assert.equal(
    (await prisma.product.findUnique({ where: { id: product.id }, select: { reactionCount: true } }))?.reactionCount,
    1,
  );
});

test("product slug changes keep active interaction and history bound to stable productId", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const renamedSlug = `${productSlug}-renamed`;

  await prisma.entityInteraction.deleteMany({
    where: { productId: product.id, userId, type: "vote" },
  });
  await prisma.productInteractionEvent.deleteMany({
    where: { productId: product.id, userId, interactionType: "vote" },
  });

  await setEntityInteractionState(userId, "product", productSlug, "vote", true, randomUUID());
  await prisma.product.update({ where: { id: product.id }, data: { slug: renamedSlug } });
  try {
    await setEntityInteractionState(userId, "product", renamedSlug, "vote", false, randomUUID());

    assert.equal(
      await prisma.entityInteraction.count({
        where: { productId: product.id, userId, type: "vote" },
      }),
      0,
    );
    const history = await prisma.productInteractionEvent.findMany({
      where: { productId: product.id, userId, interactionType: "vote" },
      orderBy: { occurredAt: "asc" },
      select: { productId: true, transition: true },
    });
    assert.deepEqual(history.map((row) => row.transition), ["added", "removed"]);
    assert.ok(history.every((row) => row.productId === product.id));
  } finally {
    await prisma.product.update({ where: { id: product.id }, data: { slug: productSlug } });
  }
});


test("a no-op requestId remains a receipt and cannot reactivate follow after a newer unfollow", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");

  await prisma.entityInteraction.deleteMany({
    where: { productId: product.id, userId, type: "follow" },
  });
  await prisma.productInteractionEvent.deleteMany({
    where: { productId: product.id, userId, interactionType: "follow" },
  });

  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());
  const staleNoopRequestId = randomUUID();
  const noop = await setEntityInteractionState(
    userId,
    "product",
    productSlug,
    "follow",
    true,
    staleNoopRequestId,
  );
  assert.equal(noop.active, true);

  const receipt = await prisma.productInteractionEvent.findUnique({
    where: { requestId: staleNoopRequestId },
    select: { transition: true },
  });
  assert.equal(receipt?.transition, "unchanged");

  await setEntityInteractionState(userId, "product", productSlug, "follow", false, randomUUID());
  const retried = await setEntityInteractionState(
    userId,
    "product",
    productSlug,
    "follow",
    true,
    staleNoopRequestId,
  );

  assert.equal(retried.duplicate, true);
  assert.equal(retried.active, false);
  assert.equal(
    await prisma.entityInteraction.count({
      where: { productId: product.id, userId, type: "follow" },
    }),
    0,
  );
  assert.equal(
    await prisma.productInteractionEvent.count({
      where: { requestId: staleNoopRequestId },
    }),
    1,
  );
});
