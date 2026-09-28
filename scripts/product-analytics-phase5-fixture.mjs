import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const allow = process.env.ALLOW_PRODUCT_ANALYTICS_SCALE_FIXTURE === "true";
const acknowledged = process.env.PRODUCT_ANALYTICS_SCALE_ENV === "isolated-staging";
const cleanup = process.argv.includes("--cleanup");
const prefixRaw = (process.env.PRODUCT_ANALYTICS_SCALE_PREFIX || "pa5").trim();
const prefix = prefixRaw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
const productCount = Math.min(
  50_000,
  Math.max(100, Number(process.env.PRODUCT_ANALYTICS_SCALE_PRODUCTS) || 10_000),
);
const eventCount = Math.min(
  5_000_000,
  Math.max(1_000, Number(process.env.PRODUCT_ANALYTICS_SCALE_EVENTS) || 1_000_000),
);
const interactionCount = Math.min(
  1_000_000,
  Math.max(1_000, Number(process.env.PRODUCT_ANALYTICS_SCALE_INTERACTIONS) || 100_000),
);
const chunkSize = Math.min(
  250_000,
  Math.max(10_000, Number(process.env.PRODUCT_ANALYTICS_SCALE_CHUNK) || 100_000),
);
const hotCount = Math.max(10, Math.floor(productCount * 0.02));
const mediumCount = Math.max(20, Math.floor(productCount * 0.18));
const tailStart = hotCount + mediumCount + 1;
const tailCount = Math.max(1, productCount - hotCount - mediumCount);

function assertSafe() {
  if (!allow || !acknowledged) {
    throw new Error(
      "Scale fixture is disabled. Set ALLOW_PRODUCT_ANALYTICS_SCALE_FIXTURE=true and PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging.",
    );
  }
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("Scale fixture refuses to run in Vercel Production.");
  }
  if (!prefix) {
    throw new Error("PRODUCT_ANALYTICS_SCALE_PREFIX is empty after sanitization.");
  }
}

async function cleanupFixture() {
  await prisma.$transaction([
    prisma.productInteractionEvent.deleteMany({
      where: { eventId: { startsWith: `${prefix}-interaction-` } },
    }),
    prisma.productAnalyticsEvent.deleteMany({
      where: { eventId: { startsWith: `${prefix}-event-` } },
    }),
    prisma.product.deleteMany({
      where: { id: { startsWith: `${prefix}-product-` } },
    }),
    prisma.user.deleteMany({ where: { id: `${prefix}-user` } }),
  ]);
}

async function insertProducts() {
  const userId = `${prefix}-user`;
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, name: "Phase 5 Fixture User" },
  });
  await prisma.$executeRawUnsafe(`
    INSERT INTO "products" (
      "id","slug","title","status","creatorId","publishedAt","createdAt","updatedAt"
    )
    SELECT
      '${prefix}-product-' || gs,
      '${prefix}-product-' || gs,
      'Phase 5 Product ' || gs,
      'published'::"ReviewStatus",
      '${userId}',
      NOW() - (((gs * 17) % 180)::text || ' days')::interval,
      NOW(),
      NOW()
    FROM generate_series(1, ${productCount}) AS gs
    ON CONFLICT ("id") DO NOTHING
  `);
}

function skewedProductSql(multiplier) {
  return `
    CASE
      WHEN gs % 10 < 5 THEN
        '${prefix}-product-' || (((gs * ${multiplier}) % ${hotCount}) + 1)
      WHEN gs % 10 < 8 THEN
        '${prefix}-product-' || (((gs * ${multiplier + 12}) % ${mediumCount}) + ${hotCount + 1})
      ELSE
        '${prefix}-product-' || (((gs * ${multiplier + 24}) % ${tailCount}) + ${tailStart})
    END
  `;
}

async function insertEvents() {
  const productExpression = skewedProductSql(17);
  for (let start = 1; start <= eventCount; start += chunkSize) {
    const end = Math.min(eventCount, start + chunkSize - 1);
    await prisma.$executeRawUnsafe(`
      INSERT INTO "product_analytics_events" (
        "id","eventId","schemaVersion","productId","eventType","anonymousId","sessionId",
        "occurredAt","receivedAt","entryPath","acquisitionChannel","discoveryPlacement",
        "attributionMethod","attributionVersion","qualityStatus"
      )
      SELECT
        '${prefix}-pae-' || gs,
        '${prefix}-event-' || gs,
        1,
        ${productExpression},
        CASE
          WHEN gs % 97 = 0 THEN 'success_native_share_product'
          WHEN gs % 89 = 0 THEN 'success_copy_share_product'
          WHEN gs % 83 = 0 THEN 'intent_share_product'
          WHEN gs % 20 = 0 THEN 'click_outbound_product'
          WHEN gs % 11 = 0 THEN 'click_card_product'
          WHEN gs % 5 = 0 THEN 'impression_card_product'
          ELSE 'view_product'
        END,
        '${prefix}-anon-' || ((gs * 19) % 50000),
        '${prefix}-session-' || ((gs * 23) % 200000),
        NOW()
          - (((gs * 17) % 90)::text || ' days')::interval
          - (((gs * 31) % 86400)::text || ' seconds')::interval,
        NOW(),
        CASE
          WHEN gs % 3 = 0 THEN '/products'
          WHEN gs % 3 = 1 THEN '/'
          ELSE '/search'
        END,
        CASE
          WHEN ((gs / 7)::bigint % 5) = 0 THEN 'search'
          WHEN ((gs / 7)::bigint % 5) = 1 THEN 'social'
          WHEN ((gs / 7)::bigint % 5) = 2 THEN 'referral'
          WHEN ((gs / 7)::bigint % 5) = 3 THEN 'campaign'
          ELSE 'direct_or_unknown'
        END,
        CASE
          WHEN ((gs / 11)::bigint % 6) = 0 THEN 'home'
          WHEN ((gs / 11)::bigint % 6) = 1 THEN 'products'
          WHEN ((gs / 11)::bigint % 6) = 2 THEN 'search'
          WHEN ((gs / 11)::bigint % 6) = 3 THEN 'category'
          WHEN ((gs / 11)::bigint % 6) = 4 THEN 'related'
          ELSE 'maker'
        END,
        'phase5_fixture',
        1,
        'accepted'
      FROM generate_series(${start}, ${end}) AS gs
      ON CONFLICT ("eventId") DO NOTHING
    `);
    console.log(
      JSON.stringify({ phase: "events", insertedThrough: end, target: eventCount }),
    );
  }
}

async function insertInteractions() {
  const userId = `${prefix}-user`;
  const productExpression = skewedProductSql(29);
  for (let start = 1; start <= interactionCount; start += chunkSize) {
    const end = Math.min(interactionCount, start + chunkSize - 1);
    await prisma.$executeRawUnsafe(`
      INSERT INTO "product_interaction_events" (
        "id","eventId","requestId","productId","userId","interactionType","transition",
        "sessionId","anonymousId","acquisitionChannel","discoveryPlacement","occurredAt",
        "metadata"
      )
      SELECT
        '${prefix}-pie-' || gs,
        '${prefix}-interaction-' || gs,
        '${prefix}-request-' || gs,
        ${productExpression},
        '${userId}',
        CASE
          WHEN gs % 4 = 0 THEN 'save'
          WHEN gs % 4 = 1 THEN 'support'
          WHEN gs % 4 = 2 THEN 'follow'
          ELSE 'vote'
        END,
        CASE
          WHEN gs % 17 = 0 THEN 'unchanged'
          WHEN gs % 5 = 0 THEN 'removed'
          ELSE 'added'
        END,
        '${prefix}-session-' || ((gs * 23) % 200000),
        '${prefix}-anon-' || ((gs * 19) % 50000),
        CASE WHEN ((gs / 7)::bigint % 2) = 0 THEN 'search' ELSE 'direct_or_unknown' END,
        CASE
          WHEN ((gs / 11)::bigint % 3) = 0 THEN 'products'
          WHEN ((gs / 11)::bigint % 3) = 1 THEN 'home'
          ELSE 'search'
        END,
        NOW() - (((gs * 17) % 90)::text || ' days')::interval,
        CASE
          WHEN gs % 17 = 0
            THEN jsonb_build_object('receiptOnly', TRUE, 'desiredState', TRUE)
          ELSE NULL
        END
      FROM generate_series(${start}, ${end}) AS gs
      ON CONFLICT ("requestId") DO NOTHING
    `);
    console.log(
      JSON.stringify({
        phase: "interactions",
        insertedThrough: end,
        target: interactionCount,
      }),
    );
  }
}

async function counts() {
  const [products, events, interactions] = await Promise.all([
    prisma.product.count({
      where: { id: { startsWith: `${prefix}-product-` } },
    }),
    prisma.productAnalyticsEvent.count({
      where: { eventId: { startsWith: `${prefix}-event-` } },
    }),
    prisma.productInteractionEvent.count({
      where: { eventId: { startsWith: `${prefix}-interaction-` } },
    }),
  ]);
  return {
    prefix,
    products,
    events,
    interactions,
    distribution: {
      hotProducts: hotCount,
      mediumProducts: mediumCount,
      tailProducts: tailCount,
      eventTrafficMix: "50% hot / 30% medium / 20% tail",
      interactionTrafficMix: "50% hot / 30% medium / 20% tail",
    },
  };
}

async function main() {
  assertSafe();
  if (cleanup) {
    await cleanupFixture();
    console.log(JSON.stringify({ phase: "cleanup", ...(await counts()) }, null, 2));
    return;
  }

  await insertProducts();
  await insertEvents();
  await insertInteractions();
  const result = await counts();
  console.log(JSON.stringify({ phase: "complete", ...result }, null, 2));
  if (
    result.products < productCount ||
    result.events < eventCount ||
    result.interactions < interactionCount
  ) {
    throw new Error("Scale fixture counts are below requested targets.");
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
