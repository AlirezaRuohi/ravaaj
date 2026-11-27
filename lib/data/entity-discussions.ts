import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { decodeDateIdCursor, descDateIdWhere, encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";
import { resolvePersonalUserPlusBadges } from "@/lib/public-profiles/plus-badge";
import { discussionLikeInfo } from "./discussion-likes";

export const DISCUSSION_PAGE_SIZE = 20;
export const DISCUSSION_REPLY_PAGE_SIZE = 5;
// Non-article discussions must remain readable during the article schema rollout.
export const discussionContentSelect = {
  id: true,
  userId: true,
  userName: true,
  question: true,
  tag: true,
  createdAt: true,
} satisfies Prisma.DiscussionSelect;

export const discussionPageSelect = {
  ...discussionContentSelect,
  user: { select: { avatar: true } },
  replies: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: DISCUSSION_REPLY_PAGE_SIZE + 1,
    include: { user: { select: { avatar: true } } } },
  _count: { select: { replies: true } },
} satisfies Prisma.DiscussionSelect;
type Row = Prisma.DiscussionGetPayload<{ select: typeof discussionPageSelect }>;

export async function mapDiscussionPage(rows: Row[], makers: Set<string>, userId?: string) {
  const [likes, badges] = await Promise.all([
    discussionLikeInfo(rows.map((row) => row.id), userId),
    resolvePersonalUserPlusBadges(rows.flatMap((row) => [row.userId, ...row.replies.map((reply) => reply.userId)]).filter((id): id is string => Boolean(id))),
  ]);
  return rows.map((row) => ({
    id: row.id, user: row.userName ?? "کاربر رواج", avatar: row.user?.avatar ?? null,
    plusBadge: badges.get(row.userId ?? "") === true, role: makers.has(row.userId ?? "") ? "سازنده" : "کاربر",
    question: row.question, tags: row.tag ? [row.tag] : ["سوال"], likes: likes.get(row.id)?.likes ?? 0,
    likedByMe: likes.get(row.id)?.likedByMe ?? false, isMine: Boolean(userId && row.userId === userId), time: "همین الان",
    replyCount: row._count.replies,
    repliesNextCursor: row.replies.length > DISCUSSION_REPLY_PAGE_SIZE ? encodeDateIdCursor(row.replies[DISCUSSION_REPLY_PAGE_SIZE - 1]) : null,
    replies: row.replies.slice(0, DISCUSSION_REPLY_PAGE_SIZE).reverse().map((reply) => ({
      id: reply.id, user: reply.userName ?? "کاربر رواج", avatar: reply.user?.avatar ?? null,
      plusBadge: badges.get(reply.userId ?? "") === true, role: makers.has(reply.userId ?? "") ? "سازنده" : "کاربر",
      text: reply.text, time: "همین الان", isMine: Boolean(userId && reply.userId === userId),
    })),
  }));
}

async function discussionContext(type: "product" | "need", rawSlug: string) {
  const slug = decodeSlug(rawSlug);
  const base = { id: true, status: true, metadata: true, ownerWorkspaceId: true } as const;
  const row = type === "product" ? await prisma.product.findUnique({ where: { slug }, select: { ...base, creatorId: true } })
    : await prisma.need.findUnique({ where: { slug }, select: { ...base, authorUserId: true, contentKind: true } });
  const meta = row?.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? row.metadata as Record<string, unknown> : {};
  if (!row || !["approved", "published"].includes(row.status) || meta.allowDiscussions === false ||
      (type === "need" && (meta.allowPublic === false || meta.allowPublic === "false" || ("contentKind" in row && row.contentKind !== "need")))) return null;
  const members = row.ownerWorkspaceId ? await prisma.workspaceMember.findMany({ where: { workspaceId: row.ownerWorkspaceId, status: "active" }, select: { userId: true } }) : [];
  const owner = "creatorId" in row ? row.creatorId : "authorUserId" in row ? row.authorUserId : null;
  const makers = new Set(members.map((member) => member.userId));
  if (typeof owner === "string") makers.add(owner);
  return { where: type === "product" ? { productId: row.id } : { needId: row.id }, makers };
}

export async function getEntityDiscussionPage(type: "product" | "need", slug: string, options: { cursor?: string | null; id?: string | null; userId?: string } = {}) {
  const context = await discussionContext(type, slug);
  if (!context) return { found: false, discussions: [], nextCursor: null };
  const cursor = decodeDateIdCursor(options.cursor);
  const rows = await prisma.discussion.findMany({
    where: { ...context.where, moderationStatus: "published", deletedAt: null,
      ...(options.id ? { id: options.id } : cursor ? descDateIdWhere(cursor) : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: DISCUSSION_PAGE_SIZE + 1, select: discussionPageSelect,
  });
  const page = rows.slice(0, DISCUSSION_PAGE_SIZE);
  const publicWhere = { ...context.where, moderationStatus: "published" as const, deletedAt: null };
  const totals = type === "need" && !options.cursor && !options.id ? await Promise.all([
    prisma.discussion.count({ where: publicWhere }),
    prisma.discussionReply.count({ where: { discussion: publicWhere } }),
  ]) : null;
  return { found: true, totalCount: totals?.[0], totalReplyCount: totals?.[1], discussions: await mapDiscussionPage(page, context.makers, options.userId),
    nextCursor: rows.length > DISCUSSION_PAGE_SIZE ? encodeDateIdCursor(page.at(-1)!) : null };
}

export async function getEntityDiscussionReplies(type: "product" | "need", slug: string, discussionId: string, options: { cursor?: string | null; userId?: string } = {}) {
  const context = await discussionContext(type, slug);
  const discussion = context ? await prisma.discussion.findFirst({ where: { ...context.where, id: discussionId, moderationStatus: "published", deletedAt: null }, select: { id: true } }) : null;
  if (!context || !discussion) return { replies: [], nextCursor: null };
  const cursor = decodeDateIdCursor(options.cursor);
  const rows = await prisma.discussionReply.findMany({ where: { discussionId, ...(cursor ? descDateIdWhere(cursor) : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: DISCUSSION_REPLY_PAGE_SIZE + 1, include: { user: { select: { avatar: true } } } });
  const page = rows.slice(0, DISCUSSION_REPLY_PAGE_SIZE);
  const badges = await resolvePersonalUserPlusBadges(page.map((reply) => reply.userId).filter((id): id is string => Boolean(id)));
  return { nextCursor: rows.length > DISCUSSION_REPLY_PAGE_SIZE ? encodeDateIdCursor(page.at(-1)!) : null,
    replies: page.reverse().map((reply) => ({ id: reply.id, user: reply.userName ?? "کاربر رواج", avatar: reply.user?.avatar ?? null,
      plusBadge: badges.get(reply.userId ?? "") === true, role: context.makers.has(reply.userId ?? "") ? "سازنده" : "کاربر",
      text: reply.text, time: "همین الان", isMine: Boolean(options.userId && reply.userId === options.userId) })) };
}
