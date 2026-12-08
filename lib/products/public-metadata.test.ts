import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { publicProductIndexingDecision } from "@/lib/seo/product-content-quality";
import { withRequestMemo } from "@/lib/cache/request-memo";

const fixture = () => ({
  id: "p1", slug: "محصول", title: "محصول واقعی", status: "approved",
  tagline: null, description: "توضیح واقعی و کامل محصول برای آشنایی با کاربرد و امکانات آن",
  category: "ابزار دیجیتال", kind: "website" as string | null, gallery: [{ src: "/images/second.webp" }],
  coverImage: "/images/cover.webp" as string | null, createdAt: new Date("2026-11-01"), updatedAt: new Date("2026-11-14"),
  creator: null, creatorId: null, ownerWorkspace: null, ownerWorkspaceId: null,
  metadata: { tagline: "شعار ذخیره‌شده", icon: "/images/icon.webp", gallery: [{ url: "/images/third.webp" }],
    creator: { name: "private legacy name", email: "private@example.test" },
  } as Record<string, unknown>,
});
let row: ReturnType<typeof fixture> | null = fixture();
let reads: unknown[] = [];
let detailQueriesAllowed = false;
let interactionCountReads = 0;
const detailRead = <T>(value: T) => async () => {
  assert.equal(detailQueriesAllowed, true, "metadata must not load detail enrichment");
  return value;
};
const fake = {
  product: {
    findUnique: async (query: unknown) => { reads.push(query); return row; },
    findMany: detailRead([]),
  },
  discussion: { findMany: detailRead([]), count: detailRead(0) }, reaction: { groupBy: detailRead([]) },
  entityInteraction: { groupBy: detailRead([]) },
};
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let interactionDelegate: Record<string, unknown> | null = null;
let originalGroupBy: unknown;
let data: typeof import("@/lib/data/products");
before(async () => {
  singleton.prisma = fake as unknown as PrismaClient;
  const db = await import("@/lib/db/prisma");
  interactionDelegate = db.prisma.entityInteraction as unknown as Record<string, unknown>;
  originalGroupBy = interactionDelegate.groupBy;
  Object.defineProperty(interactionDelegate, "groupBy", {
    configurable: true,
    writable: true,
    value: async (query: { where?: { slug?: unknown } }) => {
      assert.equal(detailQueriesAllowed, true, "metadata must not load detail enrichment");
      if (typeof query.where?.slug === "string") interactionCountReads++;
      return [
        { type: "support", _count: { _all: 4 } },
        { type: "follow", _count: { _all: 3 } },
        { type: "vote", _count: { _all: 2 } },
      ];
    },
  });
  data = await import("@/lib/data/products");
});
after(() => {
  if (interactionDelegate) {
    if (originalGroupBy === undefined) delete interactionDelegate.groupBy;
    else Object.defineProperty(interactionDelegate, "groupBy", { configurable: true, writable: true, value: originalGroupBy });
  }
  if (original) singleton.prisma = original;
  else delete singleton.prisma;
});

test("public metadata uses one narrow query, decodes Persian slugs and excludes private fields", async () => {
  row = fixture(); reads = []; detailQueriesAllowed = false;
  const metadata = await data.dbGetPublicProductMetadata(encodeURIComponent(row.slug));
  assert.ok(metadata);
  assert.equal(reads.length, 1);
  const query = reads[0] as { where: { slug: string }; select: Record<string, boolean>; include?: unknown };
  assert.equal(query.where.slug, row.slug);
  assert.equal(query.include, undefined);
  assert.deepEqual(Object.keys(query.select).sort(), ["category", "coverImage", "description", "gallery", "kind", "metadata", "slug", "status", "tagline", "title"].sort());
  assert.equal(metadata.tagline, "شعار ذخیره‌شده");
  assert.deepEqual(metadata.gallery.map((image) => image.src), ["/images/cover.webp", "/images/second.webp", "/images/third.webp"]);
  assert.equal("creator" in metadata, false);
  assert.equal(JSON.stringify(metadata).includes("private@example.test"), false);
});

test("missing and every nonpublic status stay out of metadata even if a viewer owns the product", async () => {
  detailQueriesAllowed = false;
  for (const status of ["draft", "pending_review", "needs_edit", "paused", "rejected", "removed"]) {
    row = { ...fixture(), status };
    assert.equal(await data.dbGetPublicProductMetadata(row.slug), undefined);
  }
  row = null;
  assert.equal(await data.dbGetPublicProductMetadata("missing"), undefined);
});

test("lean metadata matches rendered public detail, including noindex, media and legacy fallbacks", async () => {
  for (const overrides of [
    {},
    { status: "published", metadata: { seoNoIndex: true, tagline: "legacy", kind: "app", gallery: [{ src: "/images/meta.webp" }] }, kind: null },
    { title: "محصول نمونه آزمایشی", description: "کوتاه", coverImage: null, gallery: [] },
  ]) {
    row = { ...fixture(), ...overrides };
    detailQueriesAllowed = false;
    const metadata = await data.dbGetPublicProductMetadata(row.slug);
    detailQueriesAllowed = true;
    const detail = await data.dbGetProductBySlug(row.slug);
    assert.ok(metadata); assert.ok(detail);
    assert.equal(detail.stats.supporters, new Intl.NumberFormat("fa-IR").format(4));
    assert.equal(detail.stats.followers, new Intl.NumberFormat("fa-IR").format(3));
    assert.equal(detail.stats.votes, new Intl.NumberFormat("fa-IR").format(2));
    for (const key of Object.keys(metadata) as (keyof typeof metadata)[]) assert.deepEqual(metadata[key], detail[key], key);
    assert.deepEqual(publicProductIndexingDecision(metadata), publicProductIndexingDecision(detail));
  }
  detailQueriesAllowed = false;
});


test("detail and initial controls share one count query per request, with fresh reads next request", async () => {
  row = fixture();
  detailQueriesAllowed = true;
  interactionCountReads = 0;
  try {
    for (let request = 1; request <= 2; request++) {
      await withRequestMemo(async () => {
        const detail = await data.dbGetProductBySlug("محصول");
        const counts = await data.getProductDetailInteractionCounts(encodeURIComponent("محصول"));
        assert.ok(detail);
        assert.deepEqual(counts, { save: 0, support: 4, follow: 3, vote: 2 });
        assert.equal(detail.stats.supporters, new Intl.NumberFormat("fa-IR").format(counts.support));
        assert.equal(interactionCountReads, request);
      });
    }
  } finally { detailQueriesAllowed = false; }
});

test("nonpublic product remains unavailable to guests and unrelated viewers", async () => {
  row = { ...fixture(), status: "draft" };
  detailQueriesAllowed = false;
  assert.equal(await data.dbGetProductBySlug("محصول"), undefined);
  assert.equal(await data.dbGetProductBySlug("محصول", "unrelated-viewer"), undefined);
});
