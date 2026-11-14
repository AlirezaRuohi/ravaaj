import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PrismaClient } from "@prisma/client";

const publishedAt = new Date("2026-11-14T08:00:00Z");
let existing: { eventKey: string }[] = [];
let settings: Record<string, unknown> = {};
let queries = 0;
const fake = {
  user: { findUnique: async () => ({ notificationSettings: settings }) },
  workspaceFollower: { findMany: async () => [{ workspaceId: "maker", createdAt: new Date("2026-10-01"), workspace: { displayName: "سازنده", slug: "maker" } }] },
  product: { findMany: async () => [{ id: "p1", ownerWorkspaceId: "maker", slug: "public-product", title: "محصول", publishedAt }] },
  need: { findMany: async () => [] }, campaign: { findMany: async () => [] }, campaignUpdate: { findMany: async () => [] },
  notificationEvent: { findMany: async () => { queries++; return existing; } },
};
let materialize: typeof import("@/lib/data/maker-follow-notifications").dbSyncMakerFollowNotifications;
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
before(async () => {
  singleton.prisma = fake as unknown as PrismaClient;
  materialize = (await import("@/lib/data/maker-follow-notifications")).dbSyncMakerFollowNotifications;
});
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });

test("existing Maker events cause one bulk lookup and zero event transactions", async () => {
  existing = [{ eventKey: "legacy:user-1:maker-follow:user-1:maker:product:p1" }]; queries = 0; settings = {};
  const count = await materialize("user-1", { createNotification: async () => assert.fail("duplicate event dispatched") });
  assert.equal(count, 0); assert.equal(queries, 1);
});

test("new Maker events retain the established per-user dedupe key and respect preferences", async () => {
  existing = []; settings = {}; const keys: string[] = [];
  assert.equal(await materialize("user-1", { createNotification: async (input) => { keys.push(input.dedupeKey!); } }), 1);
  assert.deepEqual(keys, ["maker-follow:user-1:maker:product:p1"]);
  settings = { makerFollowNotifications: { maker: { newProducts: false } } };
  assert.equal(await materialize("user-1", { createNotification: async () => assert.fail("disabled preference dispatched") }), 0);
});
