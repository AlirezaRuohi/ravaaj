import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const userId = `analytics-user-${suffix}`;
const productSlug = `analytics-product-${suffix}`;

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

test(
  "product analytics interaction commands are idempotent and keep append-only history",
  { skip: !enabled },
  async () => {
    const { ReviewStatus } = await import("@prisma/client");
    const { setEntityInteractionState } = await import("@/lib/data/interactions");

    await prisma.user.create({ data: { id: userId } });
    const product = await prisma.product.create({
      data: {
        slug: productSlug,
        title: "محصول تست تحلیل",
        creatorId: userId,
        status: ReviewStatus.published,
      },
    });

    const addRequestId = randomUUID();
    const first = await setEntityInteractionState(
      userId,
      "product",
      productSlug,
      "follow",
      true,
      addRequestId,
      {
        sessionId: "session-one",
        anonymousId: "anonymous-one",
        acquisitionChannel: "search",
        discoveryPlacement: "products",
      },
    );
    assert.equal(first.active, true);
    assert.equal(first.duplicate, false);

    const retry = await setEntityInteractionState(
      userId,
      "product",
      productSlug,
      "follow",
      true,
      addRequestId,
      {
        sessionId: "session-one",
        anonymousId: "anonymous-one",
        acquisitionChannel: "search",
        discoveryPlacement: "products",
      },
    );
    assert.equal(retry.active, true);
    assert.equal(retry.duplicate, true);

    await assert.rejects(
      () =>
        setEntityInteractionState(
          userId,
          "product",
          productSlug,
          "save",
          true,
          addRequestId,
        ),
      /PRODUCT_INTERACTION_REQUEST_ID_CONFLICT/,
    );

    const removeRequestId = randomUUID();
    const removed = await setEntityInteractionState(
      userId,
      "product",
      productSlug,
      "follow",
      false,
      removeRequestId,
    );
    assert.equal(removed.active, false);

    assert.equal(
      await prisma.entityInteraction.count({
        where: { productId: product.id, userId, type: "follow" },
      }),
      0,
    );
    const history = await prisma.productInteractionEvent.findMany({
      where: { productId: product.id, userId, interactionType: "follow" },
      orderBy: { occurredAt: "asc" },
      select: { requestId: true, transition: true, productId: true },
    });
    assert.equal(history.length, 2);
    assert.deepEqual(history.map((row) => row.transition), ["added", "removed"]);
    assert.equal(history[0]?.requestId, addRequestId);
    assert.equal(history[1]?.requestId, removeRequestId);
    assert.ok(history.every((row) => row.productId === product.id));
  },
);

test(
  "daily aggregate rebuild is deterministic and does not double count on retry",
  { skip: !enabled },
  async () => {
    const { ReviewStatus } = await import("@prisma/client");
    const { rebuildProductAnalyticsDailyBucket } = await import("@/lib/product-analytics/aggregation");

    let product = await prisma.product.findUnique({ where: { slug: productSlug } });
    if (!product) {
      await prisma.user.upsert({ where: { id: userId }, update: {}, create: { id: userId } });
      product = await prisma.product.create({
        data: {
          slug: productSlug,
          title: "محصول تست تجمیع",
          creatorId: userId,
          status: ReviewStatus.published,
        },
      });
    }

    const occurredAt = new Date("2026-09-20T10:00:00.000Z");
    const common = {
      productId: product.id,
      occurredAt,
      qualityStatus: "accepted",
      anonymousId: "analytics-browser",
      sessionId: "analytics-session",
    };
    await prisma.productAnalyticsEvent.createMany({
      data: [
        { ...common, eventId: randomUUID(), eventType: "view_product", pageViewId: randomUUID() },
        { ...common, eventId: randomUUID(), eventType: "click_outbound_product", targetKind: "website" },
        { ...common, eventId: randomUUID(), eventType: "impression_card_product", exposureId: "exposure-one" },
        { ...common, eventId: randomUUID(), eventType: "click_card_product", exposureId: "exposure-one" },
      ],
    });

    await rebuildProductAnalyticsDailyBucket("2026-09-20");
    await rebuildProductAnalyticsDailyBucket("2026-09-20");

    const rows = await prisma.productAnalyticsDaily.findMany({
      where: { productId: product.id, schemaVersion: 1 },
    });
    const row = rows.find((item) => item.reportDate.toISOString().startsWith("2026-09-19T20:30:00"));
    assert.ok(row);
    assert.equal(row.validViews, 1);
    assert.equal(row.sessions, 1);
    assert.equal(row.outboundClicks, 1);
    assert.equal(row.cardImpressions, 1);
    assert.equal(row.cardClicks, 1);
    assert.equal(
      await prisma.productAnalyticsDaily.count({
        where: { productId: product.id, reportDate: row.reportDate, schemaVersion: 1 },
      }),
      1,
    );
  },
);
