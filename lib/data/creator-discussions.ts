import { Prisma, WorkspaceMemberRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { discussionContentSelect } from "@/lib/data/entity-discussions";
import { dbDiscussionLikeInfo, resolveUserDisplay } from "@/lib/data/products";
import { getPublicMakerIdentity } from "@/lib/public-profiles/makers";
import { resolvePersonalUserPlusBadges } from "@/lib/public-profiles/plus-badge";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

// گفت‌وگوهای صفحه سازنده به‌جای یک محصول/نیاز/همراهی به خودِ ورک‌اسپیس سازنده
// وصل می‌شوند. شکل خروجی عیناً همان گفت‌وگوی صفحه محصول است تا هر دو بخش با یک
// تجربه (ثبت، پاسخ، لایک، ویرایش و حذف) کار کنند.

const DISCUSSION_LIKE = { entityType: "discussion", type: "like" } as const;
const MAX_DISCUSSIONS = 50;
const DISCUSSION_TAGS = ["سوال", "تجربه استفاده", "امکانات", "پشتیبانی"] as const;

export type CreatorDiscussionReply = {
  id: string;
  user: string;
  avatar: string | null;
  plusBadge: boolean;
  role: string;
  text: string;
  time: string;
  isMine: boolean;
};

export type CreatorDiscussion = {
  id: string;
  user: string;
  avatar: string | null;
  plusBadge: boolean;
  role: string;
  question: string;
  tags: string[];
  likes: number;
  likedByMe: boolean;
  isMine: boolean;
  time: string;
  replies: CreatorDiscussionReply[];
};

function formatDiscussionTime(value: Date) {
  try {
    return new Intl.DateTimeFormat("fa-IR", { month: "long", day: "numeric" }).format(value);
  } catch {
    return "";
  }
}

async function makerMemberUserIds(workspaceId: string) {
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId, status: "active" },
    select: { userId: true },
  });
  return new Set(members.map((member) => member.userId));
}

export async function dbGetCreatorDiscussions(rawSlug: string, userId?: string): Promise<CreatorDiscussion[]> {
  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return [];

  const rows = await prisma.discussion.findMany({
    where: { workspaceId: maker.id, moderationStatus: "published", deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: MAX_DISCUSSIONS,
    select: {
      ...discussionContentSelect,
      user: { select: { avatar: true } },
      replies: { orderBy: { createdAt: "asc" }, include: { user: { select: { avatar: true } } } },
    },
  });
  if (!rows.length) return [];

  const [makerUserIds, likeInfo, personalPlusBadges] = await Promise.all([
    makerMemberUserIds(maker.id),
    dbDiscussionLikeInfo(rows.map((discussion) => discussion.id), userId),
    resolvePersonalUserPlusBadges(
      rows.flatMap((discussion) => [
        ...(discussion.userId ? [discussion.userId] : []),
        ...discussion.replies.flatMap((reply) => (reply.userId ? [reply.userId] : [])),
      ]),
    ),
  ]);

  return rows.map((discussion) => {
    const like = likeInfo.get(discussion.id);
    return {
      id: discussion.id,
      user: discussion.userName ?? "کاربر رواج",
      avatar: discussion.user?.avatar ?? null,
      plusBadge: Boolean(discussion.userId) && personalPlusBadges.get(discussion.userId ?? "") === true,
      role: discussion.userId && makerUserIds.has(discussion.userId) ? "سازنده" : "کاربر",
      question: discussion.question,
      tags: discussion.tag ? [discussion.tag] : ["سوال"],
      likes: like?.likes ?? 0,
      likedByMe: like?.likedByMe ?? false,
      isMine: Boolean(userId) && discussion.userId === userId,
      time: formatDiscussionTime(discussion.createdAt),
      replies: discussion.replies.map((reply) => ({
        id: reply.id,
        user: reply.userName ?? "کاربر رواج",
        avatar: reply.user?.avatar ?? null,
        plusBadge: Boolean(reply.userId) && personalPlusBadges.get(reply.userId ?? "") === true,
        role: reply.userId && makerUserIds.has(reply.userId) ? "سازنده" : "کاربر",
        text: reply.text,
        time: formatDiscussionTime(reply.createdAt),
        isMine: Boolean(userId) && reply.userId === userId,
      })),
    };
  });
}

export async function dbAddCreatorDiscussion(
  rawSlug: string,
  input: { question?: string; tag?: string; userId?: string },
) {
  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return { ok: false as const, error: "سازنده پیدا نشد.", status: 404 };
  if (!input.userId) return { ok: false as const, error: "برای ثبت گفت‌وگو ابتدا وارد شو.", status: 401 };

  const question = input.question?.trim();
  if (!question || question.length < 3 || question.length > 1000) {
    return { ok: false as const, error: "متن گفت‌وگو باید بین ۳ تا ۱۰۰۰ نویسه باشد.", status: 400 };
  }

  const userId = input.userId;
  const userDisplay = await resolveUserDisplay(userId);
  const isMaker = await userCanManageOwnedEntity({ userId, ownerWorkspaceId: maker.id });
  const tag = input.tag?.trim().slice(0, 40)
    || (DISCUSSION_TAGS as readonly string[])[0];

  const discussion = await prisma.discussion.create({
    data: {
      workspaceId: maker.id,
      userId,
      userName: userDisplay.name,
      userRole: isMaker ? "سازنده" : "کاربر",
      question,
      tag,
      moderationStatus: "published",
    },
    select: { ...discussionContentSelect, userRole: true },
  });
  const plusBadge = (await resolvePersonalUserPlusBadges([userId])).get(userId) === true;

  return {
    ok: true as const,
    data: {
      id: discussion.id,
      user: discussion.userName ?? "کاربر رواج",
      avatar: userDisplay.avatar ?? null,
      plusBadge,
      role: discussion.userRole ?? "کاربر",
      question: discussion.question,
      tags: [discussion.tag ?? "سوال"],
      likes: 0,
      likedByMe: false,
      isMine: true,
      time: "همین الان",
      replies: [] as CreatorDiscussionReply[],
    },
  };
}

export async function dbAddCreatorDiscussionReply(
  rawSlug: string,
  discussionId: string,
  input: { text?: string; userId?: string },
) {
  if (!input.userId) return { ok: false as const, error: "برای ثبت پاسخ ابتدا وارد شو.", status: 401 };
  const text = input.text?.trim();
  if (!text || text.length < 2 || text.length > 1000) {
    return { ok: false as const, error: "متن پاسخ باید بین ۲ تا ۱۰۰۰ نویسه باشد.", status: 400 };
  }

  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return { ok: false as const, error: "سازنده پیدا نشد.", status: 404 };

  const discussion = await prisma.discussion.findFirst({
    where: { id: discussionId, workspaceId: maker.id, moderationStatus: "published", deletedAt: null },
    select: { id: true, userId: true },
  });
  if (!discussion) return { ok: false as const, error: "این گفت‌وگو قابل پاسخ نیست.", status: 404 };

  const userId = input.userId;
  const userDisplay = await resolveUserDisplay(userId);
  const isMaker = await userCanManageOwnedEntity({ userId, ownerWorkspaceId: maker.id });
  const reply = await prisma.discussionReply.create({
    data: {
      discussionId,
      userId,
      userName: userDisplay.name,
      userRole: isMaker ? "سازنده" : "کاربر",
      text,
    },
  });

  if (discussion.userId && discussion.userId !== userId) {
    await dbCreateNotification({
      userId: discussion.userId,
      type: "reply",
      actorName: userDisplay.name,
      title: `${userDisplay.name} به گفت‌وگوی تو پاسخ داد`,
      body: text.slice(0, 120),
      entityType: null,
      entitySlug: null,
      discussionId,
    });
  }

  const plusBadge = (await resolvePersonalUserPlusBadges([userId])).get(userId) === true;

  return {
    ok: true as const,
    data: {
      id: reply.id,
      user: reply.userName ?? "کاربر رواج",
      avatar: userDisplay.avatar ?? null,
      plusBadge,
      role: reply.userRole ?? "کاربر",
      text: reply.text,
      time: "همین الان",
      isMine: true,
    },
  };
}

export async function dbCreatorDiscussionMatches(rawSlug: string, discussionId: string) {
  if (!discussionId) return false;
  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return false;
  const row = await prisma.discussion.findFirst({
    where: { id: discussionId, workspaceId: maker.id, moderationStatus: "published", deletedAt: null },
    select: { id: true },
  });
  return Boolean(row);
}

export async function dbToggleCreatorDiscussionLike(
  userId: string,
  rawSlug: string,
  discussionId: string,
  desiredState?: boolean,
) {
  if (!discussionId) return { ok: false as const, status: 400, error: "Discussion id required" };

  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return { ok: false as const, status: 404, error: "سازنده پیدا نشد." };

  const discussion = await prisma.discussion.findFirst({
    where: { id: discussionId, workspaceId: maker.id, moderationStatus: "published", deletedAt: null },
    select: { id: true },
  });
  if (!discussion) return { ok: false as const, status: 404, error: "گفت‌وگو پیدا نشد." };

  return prisma.$transaction(async (tx) => {
    // pg_advisory_xact_lock returns void; cast it so Prisma can deserialize the row.
    await tx.$queryRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`discussion-like:${userId}:${discussionId}`}))::text`,
    );
    const existing = await tx.entityInteraction.findFirst({
      where: { userId, ...DISCUSSION_LIKE, slug: discussionId },
      select: { id: true },
    });
    const willLike = typeof desiredState === "boolean" ? desiredState : !existing;

    if (willLike && !existing) {
      await tx.entityInteraction.create({ data: { userId, ...DISCUSSION_LIKE, slug: discussionId } });
    } else if (!willLike && existing) {
      await tx.entityInteraction.delete({ where: { id: existing.id } });
    }

    const likes = await tx.entityInteraction.count({ where: { ...DISCUSSION_LIKE, slug: discussionId } });
    return { ok: true as const, liked: willLike, likes };
  });
}

export async function dbDeleteCreatorDiscussion(userId: string, rawSlug: string, discussionId: string) {
  const maker = await getPublicMakerIdentity(rawSlug);
  if (!maker) return { ok: false as const, status: 404, error: "سازنده پیدا نشد." };

  const discussion = await prisma.discussion.findFirst({
    where: { id: discussionId, workspaceId: maker.id },
    select: { userId: true },
  });
  if (!discussion) return { ok: false as const, status: 404, error: "گفت‌وگو پیدا نشد." };

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: maker.id, userId } },
    select: { status: true, role: true },
  });
  const canManage = membership?.status === "active"
    && (membership.role === WorkspaceMemberRole.owner || membership.role === WorkspaceMemberRole.admin);
  if (discussion.userId !== userId && !canManage) {
    return { ok: false as const, status: 403, error: "اجازه حذف این گفت‌وگو را نداری." };
  }

  await prisma.$transaction([
    prisma.discussion.update({
      where: { id: discussionId },
      data: {
        question: "این گفت‌وگو توسط نویسنده یا مالک محتوا حذف شده است.",
        moderationStatus: "removed",
        deletedAt: new Date(),
      },
      select: { id: true },
    }),
    prisma.entityInteraction.deleteMany({ where: { ...DISCUSSION_LIKE, slug: discussionId } }),
  ]);
  return { ok: true as const, softDeleted: true as const };
}
