import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PrismaClient } from "@prisma/client";

const at = new Date("2026-11-15");
const rows = Array.from({ length: 205 }, (_, i) => ({ id: `n${String(i).padStart(3, "0")}`, createdAt: at, updatedAt: at })).reverse();
let reads = 0;
const fake = { need: { findMany: async ({ where, take }: {
  where: { AND: { contentKind: string; OR: unknown[] }; OR?: { id?: { lt: string } }[] }; take: number;
}) => {
  reads++;
  assert.equal(take, 100);
  assert.equal(where.AND.contentKind, "need");
  assert.deepEqual(where.AND.OR, [{ ownerWorkspaceId: "w1" }, { ownerWorkspaceId: null, authorUserId: "u1" }]);
  const cursor = where.OR?.find((part) => part.id)?.id?.lt;
  return rows.filter((row) => !cursor || row.id < cursor).slice(0, take);
} } };
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let data: typeof import("./needs");
before(async () => { singleton.prisma = fake as unknown as PrismaClient; data = await import("./needs"); });
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });

test("workspace needs retain every owned row across bounded equal-timestamp batches", async () => {
  const owned = await data.dbListNeedsForWorkspace("w1", "u1");
  assert.equal(reads, 3);
  assert.equal(owned.length, 205);
  assert.equal(new Set(owned.map((row) => row.id)).size, 205);
});
