import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { PrismaClient } from "@prisma/client";

let hidden = false;
let failed = false;
let query: { where: Record<string, unknown> } | undefined;
const model = { findMany: async (input: typeof query) => {
  query = input; if (failed) throw new Error("database down");
  return hidden ? [] : [{ slug: "public" }, { slug: "private", metadata: { allowPublic: "false" } }];
} };
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let retain: typeof import("./discovery-visibility").retainPublicDiscovery;
before(async () => { singleton.prisma = { product: model, need: model, campaign: model } as unknown as PrismaClient;
  retain = (await import("./discovery-visibility")).retainPublicDiscovery; });
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });
beforeEach(() => { hidden = false; failed = false; query = undefined; });

test("a cached public card disappears immediately after its live publication is withdrawn", async () => {
  const cards = [{ slug: "public", title: "old cached title" }];
  assert.equal((await retain("product", cards)).length, 1);
  hidden = true; assert.deepEqual(await retain("product", cards), []);
  assert.deepEqual((query!.where.status as { in: string[] }).in, ["approved", "published"]);
});

test("need visibility and campaign lifecycle are checked outside shared cached payloads", async () => {
  assert.deepEqual(await retain("need", [{ slug: "public" }, { slug: "private" }]), [{ slug: "public" }]);
  assert.equal(query!.where.contentKind, "need");
  await retain("campaign", [{ slug: "public" }]);
  assert.ok(Array.isArray((query!.where.lifecycleStatus as { in: string[] }).in));
});

test("database failures cannot authorize stale cached visibility", async () => {
  failed = true; await assert.rejects(retain("need", [{ slug: "private" }]), /database down/);
});
