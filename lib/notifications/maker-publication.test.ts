import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { BackgroundJob, PrismaClient } from "@prisma/client";

const publishedAt = new Date("2020-01-01T10:00:00Z");
let visible = true;
let future = false;
let lock = true;
let followerReads = 0;
let state: { events: Map<string, Record<string, unknown>>; deliveries: Set<string>; jobs: Set<string>; updates: Record<string, unknown>[] };
const follows = Array.from({ length: 121 }, (_, index) => ({ id: `f${String(index).padStart(3, "0")}`, userId: `u${index}`,
  createdAt: index === 120 ? new Date("2999-01-01") : new Date("2019-01-01"),
  user: { notificationSettings: index === 5 ? { makerFollowNotifications: { w1: { newProducts: false } } } : {} } }));
const source = () => ({ id: "p1", slug: "product", title: "محصول", status: visible ? "published" : "draft",
  metadata: { allowPublic: visible }, contentKind: "need", ownerWorkspaceId: "w1", ownerWorkspace: { displayName: "سازنده" },
  lifecycleStatus: "active", publishedAt: future ? new Date("2999-01-01") : publishedAt });
const tx = {
  product: { findUnique: async () => source() }, need: { findUnique: async () => source() }, campaign: { findUnique: async () => source() },
  workspaceFollower: { findMany: async ({ where, take }: { where: { createdAt: { lte: Date }; id?: { gt: string }; workspaceId: string }; take: number }) => {
    followerReads++; assert.equal(where.workspaceId, "w1"); assert.equal(take, 101);
    return follows.filter((item) => item.createdAt <= where.createdAt.lte && (!where.id || item.id > where.id.gt)).slice(0, take);
  } },
  notificationEvent: {
    createMany: async ({ data }: { data: Record<string, unknown>[] }) => { for (const event of data) {
      const key = String(event.eventKey); if (!state.events.has(key)) state.events.set(key, { ...event, id: `e${state.events.size}` });
    } },
    findMany: async ({ where }: { where: { eventKey: { in: string[] } } }) => where.eventKey.in.map((key) => state.events.get(key)!),
  },
  notificationDelivery: { createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
    for (const item of data) state.deliveries.add([item.eventId, item.recipientKey, item.channel, item.destinationKey].join(":"));
  } },
  backgroundJob: {
    upsert: async ({ where, create }: { where: { dedupeKey: string }; create: Record<string, unknown> }) => { state.jobs.add(where.dedupeKey); return { id: "outbox", ...create }; },
    createMany: async ({ data }: { data: { dedupeKey: string }[] }) => { for (const item of data) state.jobs.add(item.dedupeKey); },
    updateMany: async ({ where, data }: { where: { result?: unknown; lockedBy?: string; status: string }; data: Record<string, unknown> }) => {
      if (where.result) return { count: 0 };
      assert.equal(where.status, "running"); assert.equal(where.lockedBy, "worker");
      if (!lock) return { count: 0 };
      state.updates.push(data); return { count: 1 };
    },
  },
};
const fake = { ...tx, $transaction: async (run: (value: typeof tx) => Promise<unknown>) => {
  const before = structuredClone(state);
  try { return await run(tx); } catch (error) { state = before; throw error; }
} };
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let data: typeof import("./maker-publication");
before(async () => { singleton.prisma = fake as unknown as PrismaClient; data = await import("./maker-publication"); });
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });
beforeEach(() => { visible = true; future = false; lock = true; followerReads = 0;
  state = { events: new Map(), deliveries: new Set(), jobs: new Set(), updates: [] }; });
const job = (payload: unknown = { kind: "product", sourceId: "p1" }) => ({ id: "j1", type: "notification.maker-fanout", payload, attempts: 1 } as BackgroundJob);

test("publication outboxes are durable, deduplicated and absent for private content", async () => {
  await data.enqueueMakerPublication(tx as never, "product", "p1");
  await data.enqueueMakerPublication(tx as never, "product", "p1");
  assert.equal(state.jobs.size, 1);
  visible = false;
  assert.equal(await data.enqueueMakerPublication(tx as never, "need", "n1"), null);
  assert.equal(state.jobs.size, 1);
});

test("bounded fanout honors follow time/preferences, resumes and does not duplicate deliveries", async () => {
  assert.deepEqual(await data.processMakerPublicationJob(job(), "worker"), { requeued: true });
  assert.equal(state.events.size, 99); assert.equal(state.deliveries.size, 396);
  const payload = state.updates.at(-1)!.payload;
  assert.deepEqual(await data.processMakerPublicationJob(job(payload), "worker"), { requeued: false });
  assert.equal(state.events.size, 119); assert.equal(state.deliveries.size, 476);
  await data.processMakerPublicationJob(job(), "worker");
  assert.equal(state.events.size, 119); assert.equal(state.deliveries.size, 476);
  assert.ok(state.events.has("legacy:u0:maker-follow:u0:w1:product:p1"));
  assert.equal(state.events.has("legacy:u5:maker-follow:u5:w1:product:p1"), false);
  assert.equal(state.events.has("legacy:u120:maker-follow:u120:w1:product:p1"), false);
});

test("a lost worker lock rolls back both fanout and its cursor", async () => {
  lock = false;
  await assert.rejects(data.processMakerPublicationJob(job(), "worker"), /lock-lost/);
  assert.equal(state.events.size, 0); assert.equal(state.deliveries.size, 0); assert.equal(state.updates.length, 0);
  lock = true; await data.processMakerPublicationJob(job(), "worker"); assert.equal(state.events.size, 99);
});

test("withdrawn publications are skipped and future dates are deferred without scanning followers", async () => {
  visible = false; await data.processMakerPublicationJob(job(), "worker");
  assert.equal(state.events.size, 0); assert.equal(followerReads, 0);
  assert.equal((state.updates.at(-1)!.result as { sourceUnavailable: boolean }).sourceUnavailable, true);
  visible = true; future = true;
  assert.deepEqual(await data.processMakerPublicationJob(job(), "worker"), { requeued: true });
  assert.equal(state.updates.at(-1)!.status, "queued"); assert.equal(followerReads, 0);
});
