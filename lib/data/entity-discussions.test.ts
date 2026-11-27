import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { Prisma, PrismaClient } from "@prisma/client";

const date = new Date("2026-11-15T10:00:00Z");
const replies = Array.from({ length: 9 }, (_, index) => ({ id: `r${String(index).padStart(3, "0")}`, createdAt: date,
  userId: null, userName: null, user: null, text: `reply ${index}` })).reverse();
const rows = Array.from({ length: 25 }, (_, index) => ({ id: `d${String(index).padStart(3, "0")}`, createdAt: date,
  productId: "p1", needId: "n1", userId: null, userName: "کاربر", user: null, question: `question ${index}`, tag: null,
  replies: replies.slice(0, 6), _count: { replies: replies.length }, moderationStatus: "published", deletedAt: null })).reverse();
let privateNeed = false;
let queries: { where: Record<string, unknown>; take: number }[] = [];
const source = (type: string) => ({ findUnique: async ({ where }: { where: { slug: string } }) => ({
  id: type === "product" ? where.slug === "other" ? "p2" : "p1" : "n1", ownerWorkspaceId: null,
  creatorId: null, authorUserId: null, status: "published", metadata: { allowPublic: !privateNeed }, contentKind: "need",
}) });
function selected<T extends { id: string }>(input: T[], where: Record<string, unknown>, take: number) {
  if (where.id) return input.filter((row) => row.id === where.id).slice(0, take);
  const cursor = (where.OR as { id?: { lt?: string } }[] | undefined)?.find((part) => part.id)?.id?.lt;
  return input.filter((row) => !cursor || row.id < cursor).slice(0, take);
}
const fake = {
  product: source("product"), need: source("need"),
  discussion: {
    count: async ({ where }: { where: Record<string, unknown> }) => {
      assert.equal(where.moderationStatus, "published"); assert.equal(where.deletedAt, null); return rows.length;
    },
    findMany: async (query: { where: Record<string, unknown>; take: number; select?: Prisma.DiscussionSelect }) => {
      queries.push(query); assert.ok(query.take <= 21);
      assert.equal(query.where.moderationStatus, "published"); assert.equal(query.where.deletedAt, null);
      assert.ok(query.select, "Existing discussion pages must select their fields explicitly");
      assert.ok(!query.select.articleId && !query.select.article, "Article schema must not be needed for other discussions");
      return selected(query.where.productId === "p2" ? [] : rows, query.where, query.take);
    },
    findFirst: async ({ where }: { where: Record<string, unknown> }) => rows.find((row) => row.id === where.id && where.productId !== "p2") ?? null,
  },
  discussionReply: { count: async ({ where }: { where: { discussion: Record<string, unknown> } }) => {
    assert.equal(where.discussion.needId, "n1"); return rows.length * replies.length;
  }, findMany: async (query: { where: Record<string, unknown>; take: number }) => {
    assert.equal(query.take, 6); return selected(replies, query.where, query.take);
  } },
  entityInteraction: { groupBy: async () => [], findMany: async () => [] },
};
const singleton = globalThis as typeof globalThis & { prisma?: PrismaClient };
const original = singleton.prisma;
let data: typeof import("./entity-discussions");
before(async () => { singleton.prisma = fake as unknown as PrismaClient; data = await import("./entity-discussions"); });
after(() => { if (original) singleton.prisma = original; else delete singleton.prisma; });
beforeEach(() => { privateNeed = false; queries = []; });

test("discussion and reply pages are bounded without losing equal-timestamp rows", async () => {
  const first = await data.getEntityDiscussionPage("product", "product");
  assert.equal(first.discussions.length, 20); assert.ok(first.nextCursor);
  assert.equal(first.discussions[0].replies.length, 5); assert.equal(first.discussions[0].replyCount, 9);
  const second = await data.getEntityDiscussionPage("product", "product", { cursor: first.nextCursor });
  assert.equal(second.discussions.length, 5); assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.discussions, ...second.discussions].map((item) => item.id)).size, 25);
  const older = await data.getEntityDiscussionReplies("product", "product", first.discussions[0].id,
    { cursor: first.discussions[0].repliesNextCursor });
  assert.equal(older.replies.length, 4); assert.equal(older.nextCursor, null);
  assert.equal(new Set([...first.discussions[0].replies, ...older.replies].map((item) => item.id)).size, 9);
});

test("a deep link outside the first page is scoped to its own public entity", async () => {
  const target = await data.getEntityDiscussionPage("product", "product", { id: "d001" });
  assert.deepEqual(target.discussions.map((item) => item.id), ["d001"]);
  assert.deepEqual((await data.getEntityDiscussionPage("product", "other", { id: "d001" })).discussions, []);
  assert.deepEqual((await data.getEntityDiscussionReplies("product", "other", "d001")).replies, []);
});

test("private needs never reveal threads or replies, even through exact ids", async () => {
  privateNeed = true;
  assert.deepEqual((await data.getEntityDiscussionPage("need", "need", { id: "d001" })).discussions, []);
  assert.deepEqual((await data.getEntityDiscussionReplies("need", "need", "d001")).replies, []);
  assert.equal(queries.length, 0);
});


test("need totals include every public thread/reply while the payload remains paged", async () => {
  const first = await data.getEntityDiscussionPage("need", "need");
  assert.equal(first.totalCount, 25); assert.equal(first.totalReplyCount, 225);
  assert.equal(first.discussions.length, 20); assert.equal(first.discussions[0].replies.length, 5);
  const next = await data.getEntityDiscussionPage("need", "need", { cursor: first.nextCursor });
  assert.equal(next.totalCount, undefined);
});
