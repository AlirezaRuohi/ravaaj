import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PrismaClient } from "@prisma/client";
let queries: unknown[] = [];
let stateQueries = 0;
const fake = {
  product: { findMany: async (query: unknown) => { queries.push(query); return [{ slug: "public" }]; } },
  need: { findMany: async (query: unknown) => { queries.push(query); return [{ slug: "public", metadata: {} }, { slug: "hidden", metadata: { allowPublic: false } }, { slug: "legacy-hidden", metadata: { allowPublic: "false" } }]; } },
  campaign: { findMany: async (query: unknown) => { queries.push(query); return [{ slug: "public" }]; } },
  entityInteraction: {
    groupBy: async (query: unknown) => { queries.push(query); return [{ slug: "public", type: "support", _count: { _all: 7 } }]; },
    findMany: async (query: unknown) => { stateQueries++; queries.push(query); return [{ slug: "public", type: "support" }]; },
  },
};
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let batch: typeof import("@/lib/data/interactions").getPublicEntityInteractionBatch;
before(async () => { singleton.prisma = fake as unknown as PrismaClient; batch = (await import("@/lib/data/interactions")).getPublicEntityInteractionBatch; });
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });

test("batch uses public-status filtering and two queries for guest state", async () => {
  queries = []; stateQueries = 0;
  const result = await batch("product", ["public", "draft"], null);
  assert.deepEqual(Object.keys(result), ["public"]);
  assert.equal(result.public.counts.support, 7);
  assert.equal(result.public.state.support, false);
  assert.equal(queries.length, 2); assert.equal(stateQueries, 0);
  assert.deepEqual((queries[0] as { where: { status: { in: string[] } } }).where.status.in, ["approved", "published"]);
});

test("viewer state is scoped to authenticated request; private needs never return state/counts", async () => {
  queries = []; stateQueries = 0;
  const result = await batch("need", ["public", "hidden", "legacy-hidden"], "viewer");
  assert.deepEqual(Object.keys(result), ["public"]);
  assert.equal(result.public.state.support, true);
  assert.equal(queries.length, 3); assert.equal(stateQueries, 1);
  assert.equal((queries[2] as { where: { userId: string } }).where.userId, "viewer");
  await assert.rejects(batch("need", Array(41).fill("public"), null));
});
