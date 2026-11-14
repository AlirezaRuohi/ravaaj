import assert from "node:assert/strict";
import { after, afterEach, before, mock, test } from "node:test";
import type { Prisma, PrismaClient } from "@prisma/client";
// Supply a database double before loading the singleton. Prisma's delegates are
// proxies, so mocking their property descriptors directly is not supported.
const prisma = {
  adminRecord: { findUnique: async (_input: unknown): Promise<unknown> => null, findFirst: async (_input: unknown): Promise<unknown> => null, update: async (_input: unknown): Promise<unknown> => ({}) },
  mediaAsset: { updateMany: async (_input: unknown) => ({ count: 0 }) },
  $transaction: async (_run: unknown): Promise<unknown> => null,
};
let records: typeof import("./records");
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
before(async () => {
  singleton.prisma = prisma as unknown as PrismaClient;
  records = await import("./records");
});
after(() => {
  if (original) singleton.prisma = original;
  else delete singleton.prisma;
});

afterEach(() => mock.restoreAll());

test("metadata lookup trims IDs, avoids empty lookups, and returns null when missing", async () => {
  const lookup = mock.method(prisma.adminRecord, "findUnique", async () => null);
  assert.equal(await records.getManagedMediaById("  "), null);
  assert.equal(lookup.mock.callCount(), 0);
  assert.equal(await records.getManagedMediaById(" MED-1 "), null);
  assert.deepEqual(lookup.mock.calls[0].arguments[0], {
    where: { entity_recordId: { entity: "mediaAssets", recordId: "MED-1" } },
  });
});

test("ownership checks reject private, hidden, removed and other users' uploads", async () => {
  let data: Record<string, unknown> = {};
  mock.method(prisma.adminRecord, "findFirst", async () => ({ data }));
  const allowed = { ownerType: "users", ownerId: "user-1", kind: "image", usage: "product-cover", status: "pending_review" };
  const check = () => records.validateUserOwnedMediaUrl({ url: "/image.webp", userId: "user-1", usage: "cover" });
  data = allowed; assert.equal(await check(), true);
  for (const patch of [
    { storageAccess: "private" }, { publicVisibility: "hidden" }, { status: "removed" },
    { ownerId: "user-2" }, { usage: "gallery" },
  ]) {
    data = { ...allowed, ...patch };
    assert.equal(await check(), false);
  }
});

test("attachment updates both records in one transaction without changing moderation", async () => {
  mock.method(prisma.adminRecord, "findFirst", async () => ({ id: "legacy-1", recordId: "MED-1", data: {
    ownerType: "user", ownerId: "user-1", uploadedByType: "user", uploaderUserId: "user-1",
    status: "pending_review", reviewStatus: "pending_review", publicVisibility: "hidden",
  } }));
  const legacy = mock.method(prisma.adminRecord, "update", async () => ({}));
  const normalized = mock.method(prisma.mediaAsset, "updateMany", async () => ({ count: 1 }));
  mock.method(prisma, "$transaction", async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) => run(prisma as unknown as Prisma.TransactionClient));
  assert.equal(await records.reassignUserManagedMediaOwnerFromValue({
    value: { cover: "/image.webp", nested: ["/image.webp"] }, userId: "user-1", ownerType: "product", ownerId: "product-1",
  }), 1);
  assert.equal(legacy.mock.callCount(), 1);
  assert.equal(normalized.mock.callCount(), 1);
  const write = legacy.mock.calls[0].arguments[0] as { data: { data: Record<string, unknown> } };
  assert.equal(write.data.data.ownerId, "product-1");
  assert.equal(write.data.data.status, "pending_review");
  assert.equal(write.data.data.publicVisibility, "hidden");
});

test("attachment cannot adopt removed, private or unrelated media", async () => {
  let patch: Record<string, unknown> = {};
  mock.method(prisma.adminRecord, "findFirst", async () => ({ id: "legacy-1", recordId: "MED-1", data: {
    ownerType: "user", ownerId: "user-1", uploadedByType: "user", uploaderUserId: "user-1", ...patch,
  } }));
  const write = mock.method(prisma, "$transaction", () => assert.fail("unauthorized attachment"));
  for (patch of [{ status: "removed" }, { storageAccess: "private" }, { ownerId: "user-2" }, { uploaderUserId: "user-2" }]) {
    assert.equal(await records.reassignUserManagedMediaOwnerFromValue({ value: "/image.webp", userId: "user-1", ownerType: "product", ownerId: "p-1" }), 0);
  }
  assert.equal(write.mock.callCount(), 0);
});
