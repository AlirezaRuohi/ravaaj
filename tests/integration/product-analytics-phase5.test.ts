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

test("concurrent page-view retries claim one receipt, one event and one lifetime increment", { skip: !enabled }, async () => {
  const product = await fixture();
  const { claimProductPageView, rememberProductViewCutover } = await import("@/lib/product-analytics/view-receipts");
  const pageViewId = randomUUID();
  const beforeCounter = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  const startingCount = beforeCounter.viewCount;
  const startingUpdatedAt = beforeCounter.updatedAt;
  const send = (eventId: string) => prisma.$transaction(async (tx) => {
    if (!(await claimProductPageView(tx, product.id, pageViewId, eventId))) return false;
    await tx.productAnalyticsEvent.create({
      data: {
        eventId, schemaVersion: 1, productId: product.id, eventType: "view_product",
        pageViewId, occurredAt: new Date(), qualityStatus: "accepted",
        anonymousId: randomUUID(), sessionId: randomUUID(),
      },
    });
    await rememberProductViewCutover(tx, product.id);
    await tx.$executeRaw`
      UPDATE "products" SET "viewCount" = "viewCount" + 1 WHERE "id" = ${product.id}
    `;
    return true;
  });
  const results = await Promise.all([send(randomUUID()), send(randomUUID())]);
  assert.deepEqual(results.slice().sort(), [false, true]);
  assert.equal(await prisma.productAnalyticsEvent.count({
    where: { productId: product.id, eventType: "view_product", pageViewId },
  }), 1);
  const afterCounter = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(afterCounter.viewCount, startingCount + 1);
  assert.equal(afterCounter.updatedAt.getTime(), startingUpdatedAt.getTime(), "Pageviews must not change product edit timestamps");
  const receiptRows = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM "product_analytics_view_receipts"
    WHERE "productId" = ${product.id} AND "pageViewId" = ${pageViewId}
  `;
  assert.equal(Number(receiptRows[0]?.count ?? BigInt(0)), 1);
  const cutoverRows = await prisma.$queryRaw<Array<{ baselineCount: number }>>`
    SELECT "baselineCount" FROM "product_analytics_view_cutovers" WHERE "productId" = ${product.id}
  `;
  assert.equal(cutoverRows[0]?.baselineCount, startingCount);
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


test("coverage incident persistence keeps a later same-bucket error open", { skip: !enabled }, async () => {
  const { applyProductAnalyticsCoverageSignal } = await import("@/lib/product-analytics/coverage");
  const key = `phase5-${suffix}-same-bucket`;
  const staleSignals = await prisma.productAnalyticsCoverageProblemSignal.findMany({
    where: { statId: { startsWith: key } },
    select: { incidentId: true },
  });
  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  await prisma.productAnalyticsCoverageIncident.deleteMany({
    where: { id: { in: staleSignals.flatMap((row) => row.incidentId ? [row.incidentId] : []) } },
  });

  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-accepted`,
      status: "accepted",
      reason: "none",
      bucketAt: new Date("2026-09-28T10:00:00.000Z"),
      signalAt: new Date("2026-09-28T10:01:00.000Z"),
    }),
  );
  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-error`,
      status: "error",
      reason: "database_write_failed",
      bucketAt: new Date("2026-09-28T10:00:00.000Z"),
      signalAt: new Date("2026-09-28T10:04:00.000Z"),
    }),
  );

  const problemSignal = await prisma.productAnalyticsCoverageProblemSignal.findFirstOrThrow({
    where: { statId: `${key}-error` },
    select: { incidentId: true },
  });
  const incident = await prisma.productAnalyticsCoverageIncident.findUnique({
    where: { id: problemSignal.incidentId ?? "" },
  });
  assert.equal(incident?.status, "open");
  assert.equal(incident?.startedAt.toISOString(), "2026-09-28T10:04:00.000Z");
  assert.equal(incident?.startUpperBoundAt?.toISOString(), "2026-09-28T10:04:00.000Z");
  assert.equal(incident?.lastProblemAt?.toISOString(), "2026-09-28T10:04:00.000Z");
  assert.equal(incident?.startPrecision, "exact_signal");

  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  if (problemSignal.incidentId) {
    await prisma.productAnalyticsCoverageIncident.deleteMany({
      where: { id: problemSignal.incidentId },
    });
  }
});

test("recovery closes an incident but preserves the historical gap", { skip: !enabled }, async () => {
  const { applyProductAnalyticsCoverageSignal } = await import("@/lib/product-analytics/coverage");
  const key = `phase5-${suffix}-recovery`;

  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-error`,
      status: "error",
      reason: "database_write_failed",
      bucketAt: new Date("2026-09-28T11:00:00.000Z"),
      signalAt: new Date("2026-09-28T11:03:00.000Z"),
    }),
  );
  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-accepted`,
      status: "accepted",
      reason: "none",
      bucketAt: new Date("2026-09-28T11:10:00.000Z"),
      signalAt: new Date("2026-09-28T11:11:00.000Z"),
    }),
  );

  const problemSignal = await prisma.productAnalyticsCoverageProblemSignal.findFirstOrThrow({
    where: { statId: `${key}-error` },
    select: { incidentId: true },
  });
  const incident = await prisma.productAnalyticsCoverageIncident.findUnique({
    where: { id: problemSignal.incidentId ?? "" },
  });
  assert.equal(incident?.status, "closed");
  assert.equal(incident?.endedAt?.toISOString(), "2026-09-28T11:11:00.000Z");
  assert.equal(incident?.affectsCoverage, true);

  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  if (problemSignal.incidentId) {
    await prisma.productAnalyticsCoverageIncident.deleteMany({
      where: { id: problemSignal.incidentId },
    });
  }
});

test("separate outages remain separate and repeated concurrent signals are idempotent", { skip: !enabled }, async () => {
  const { applyProductAnalyticsCoverageSignal } = await import("@/lib/product-analytics/coverage");
  const key = `phase5-${suffix}-episodes`;
  const signal = (statId: string, status: string, at: string) =>
    prisma.$transaction((tx) =>
      applyProductAnalyticsCoverageSignal(tx, {
        statId,
        status,
        reason: status === "error" ? "database_write_failed" : "none",
        bucketAt: new Date(at.replace(/:\d{2}\.000Z$/, ":00.000Z")),
        signalAt: new Date(at),
      }),
    );

  await Promise.all([
    signal(`${key}-error-1`, "error", "2026-09-28T12:04:00.000Z"),
    signal(`${key}-error-1`, "error", "2026-09-28T12:04:00.000Z"),
  ]);
  await signal(`${key}-ok-1`, "accepted", "2026-09-28T12:10:00.000Z");
  await signal(`${key}-error-2`, "error", "2026-09-28T13:04:00.000Z");

  const problemSignals = await prisma.productAnalyticsCoverageProblemSignal.findMany({
    where: { statId: { startsWith: key } },
    select: { incidentId: true },
  });
  const incidentIds = [...new Set(problemSignals.flatMap((row) => row.incidentId ? [row.incidentId] : []))];
  const rows = await prisma.productAnalyticsCoverageIncident.findMany({
    where: { id: { in: incidentIds } },
    orderBy: { startedAt: "asc" },
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.status, "closed");
  assert.equal(rows[1]?.status, "open");

  await signal(`${key}-ok-2`, "accepted", "2026-09-28T13:10:00.000Z");
  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  await prisma.productAnalyticsCoverageIncident.deleteMany({
    where: { id: { in: incidentIds } },
  });
});

test("disabled collection is persisted as a historical interval and closed on accepted recovery", { skip: !enabled }, async () => {
  const { applyProductAnalyticsCoverageSignal } = await import("@/lib/product-analytics/coverage");
  const key = `phase5-${suffix}-disabled`;

  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-disabled`,
      status: "ignored",
      reason: "feature_disabled",
      bucketAt: new Date("2026-09-28T14:00:00.000Z"),
      signalAt: new Date("2026-09-28T14:02:00.000Z"),
    }),
  );
  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-ok`,
      status: "accepted",
      reason: "none",
      bucketAt: new Date("2026-09-28T14:10:00.000Z"),
      signalAt: new Date("2026-09-28T14:11:00.000Z"),
    }),
  );

  const problemSignal = await prisma.productAnalyticsCoverageProblemSignal.findFirstOrThrow({
    where: { statId: `${key}-disabled` },
    select: { incidentId: true },
  });
  const incident = await prisma.productAnalyticsCoverageIncident.findUnique({
    where: { id: problemSignal.incidentId ?? "" },
  });
  assert.equal(incident?.reason, "ingestion_disabled");
  assert.equal(incident?.status, "closed");
  assert.equal(incident?.endedAt?.toISOString(), "2026-09-28T14:11:00.000Z");

  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  if (problemSignal.incidentId) {
    await prisma.productAnalyticsCoverageIncident.deleteMany({
      where: { id: problemSignal.incidentId },
    });
  }
});

test("admin summary reports follow net/current state, excludes unchanged receipts, and separates share outcomes", { skip: !enabled }, async () => {
  const product = await fixture();
  const { setEntityInteractionState } = await import("@/lib/data/interactions");
  const { getProductAnalyticsSummary } = await import("@/lib/product-analytics/reports");

  await prisma.entityInteraction.deleteMany({
    where: { productId: product.id, userId, type: "follow" },
  });
  await prisma.productInteractionEvent.deleteMany({
    where: { productId: product.id, userId, interactionType: "follow" },
  });
  await prisma.productAnalyticsEvent.deleteMany({
    where: { productId: product.id },
  });

  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());
  await setEntityInteractionState(userId, "product", productSlug, "follow", false, randomUUID());
  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());
  await setEntityInteractionState(userId, "product", productSlug, "follow", true, randomUUID());

  const now = new Date();
  const eventBase = {
    schemaVersion: 1,
    productId: product.id,
    actorUserId: userId,
    anonymousId: `anon-${suffix}`,
    sessionId: `session-${suffix}`,
    occurredAt: now,
    receivedAt: now,
    qualityStatus: "accepted",
  };
  await prisma.productAnalyticsEvent.createMany({
    data: [
      { ...eventBase, eventId: randomUUID(), eventType: "intent_share_product" },
      { ...eventBase, eventId: randomUUID(), eventType: "success_copy_share_product" },
      { ...eventBase, eventId: randomUUID(), eventType: "intent_share_product" },
    ],
  });

  const previousFlag = process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED;
  process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = "true";
  try {
    const range = {
      from: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      to: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      previousFrom: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      previousTo: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      timezone: "Asia/Tehran" as const,
    };
    const report = await getProductAnalyticsSummary(product.id, range);
    assert.ok(report);
    assert.deepEqual(report.summary.interactions.follow, {
      adds: 2,
      removes: 1,
      uniqueAddUsers: 1,
      uniqueRemoveUsers: 1,
      net: 1,
      activeCurrent: 1,
    });
    assert.equal(report.summary.shares.intents, 2);
    assert.equal(report.summary.shares.copySuccess, 1);
    assert.equal(report.summary.shares.nativeSuccess, 0);
    assert.equal(report.summary.shares.successful, 1);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED;
    } else {
      process.env.PRODUCT_ANALYTICS_INGESTION_ENABLED = previousFlag;
    }
  }
});


test("an out-of-order older accepted signal cannot close a later same-bucket error", { skip: !enabled }, async () => {
  const { applyProductAnalyticsCoverageSignal } = await import("@/lib/product-analytics/coverage");
  const key = `phase5-${suffix}-signal-order`;

  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-error`,
      status: "error",
      reason: "database_write_failed",
      bucketAt: new Date("2026-09-28T15:00:00.000Z"),
      signalAt: new Date("2026-09-28T15:04:00.000Z"),
    }),
  );
  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-older-accepted`,
      status: "accepted",
      reason: "none",
      bucketAt: new Date("2026-09-28T15:00:00.000Z"),
      signalAt: new Date("2026-09-28T15:01:00.000Z"),
    }),
  );

  const problemSignal = await prisma.productAnalyticsCoverageProblemSignal.findFirstOrThrow({
    where: { statId: `${key}-error` },
    select: { incidentId: true },
  });
  const incident = await prisma.productAnalyticsCoverageIncident.findUnique({
    where: { id: problemSignal.incidentId ?? "" },
  });
  assert.equal(incident?.status, "open");
  assert.equal(incident?.endedAt, null);

  await prisma.$transaction((tx) =>
    applyProductAnalyticsCoverageSignal(tx, {
      statId: `${key}-newer-accepted`,
      status: "accepted",
      reason: "none",
      bucketAt: new Date("2026-09-28T15:10:00.000Z"),
      signalAt: new Date("2026-09-28T15:11:00.000Z"),
    }),
  );
  await prisma.productAnalyticsCoverageProblemSignal.deleteMany({
    where: { statId: { startsWith: key } },
  });
  if (problemSignal.incidentId) {
    await prisma.productAnalyticsCoverageIncident.deleteMany({
      where: { id: problemSignal.incidentId },
    });
  }
});
