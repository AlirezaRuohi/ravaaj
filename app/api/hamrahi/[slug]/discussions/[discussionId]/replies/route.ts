import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { dbAddReply } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { dbGetCampaignAccess } from "@/lib/data/campaign-access";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { decodeDateIdCursor, ascDateIdWhere, encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";
import { resolvePersonalUserPlusBadges } from "@/lib/public-profiles/plus-badge";

const MAX_BODY_BYTES = 8192;

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  const access = await dbGetCampaignAccess(slug, { userId });
  if (!access.canView || !access.campaign) return NextResponse.json({ error: "همراهی در دسترس نیست." }, { status: 404 });
  const search = new URL(request.url).searchParams;
  const limit = Math.min(50, Math.max(1, Number(search.get("limit")) || 20));
  const cursor = search.get("cursor");
  let dateCursor = decodeDateIdCursor(cursor);
  if (!dateCursor && cursor) {
    const legacy = await prisma.discussionReply.findUnique({ where: { id: cursor }, select: { id: true, createdAt: true } });
    dateCursor = legacy;
  }
  const rows = await prisma.discussionReply.findMany({
    where: {
      discussionId,
      discussion: { campaignId: access.campaign.id, deletedAt: null, moderationStatus: "published" },
      ...(dateCursor ? ascDateIdWhere(dateCursor) : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit + 1,
    include: { user: { select: { avatar: true } } },
  });
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const makerMembers = access.campaign.ownerWorkspaceId
    ? await prisma.workspaceMember.findMany({ where: { workspaceId: access.campaign.ownerWorkspaceId, status: "active" }, select: { userId: true } })
    : [];
  const makerUserIds = new Set([
    ...makerMembers.map((item) => item.userId),
    ...(access.campaign.creatorId ? [access.campaign.creatorId] : []),
  ]);
  const personalPlusBadges = await resolvePersonalUserPlusBadges(
    pageRows.flatMap((reply) => reply.userId ? [reply.userId] : []),
  );
  return NextResponse.json({
    replies: pageRows.map((reply) => ({
      id: reply.id,
      user: reply.userName ?? "کاربر رواج",
      avatar: reply.user?.avatar ?? null,
      plusBadge: Boolean(reply.userId) && personalPlusBadges.get(reply.userId ?? "") === true,
      role: reply.userId && makerUserIds.has(reply.userId) ? "سازنده" : "کاربر",
      text: reply.text,
      createdAt: reply.createdAt.toISOString(),
    })),
    nextCursor: hasMore && pageRows.at(-1) ? encodeDateIdCursor(pageRows.at(-1)!) : null,
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { text?: string; user?: string; role?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت پاسخ ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-discussion-reply", identifier: userId, limit: 20, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const access = await dbGetCampaignAccess(slug, { userId });
  if (!access.canInteract) return NextResponse.json({ error: "گفت‌وگوهای این همراهی در حالت فقط‌خواندنی هستند." }, { status: 409 });
  const text = String(body.text ?? "").trim();
  if (text.length < 2 || text.length > 1000) return NextResponse.json({ error: "پاسخ باید بین ۲ تا ۱۰۰۰ نویسه باشد." }, { status: 400 });
  const discussion = await prisma.discussion.findFirst({ where: { id: discussionId, moderationStatus: "published", deletedAt: null, campaign: { slug: decodeSlug(slug) } }, select: { campaign: { select: { creatorId: true, discussionsClosed: true } } } });
  if (!discussion) return NextResponse.json({ error: "گفت‌وگو پیدا نشد." }, { status: 404 });
  if (discussion.campaign?.discussionsClosed && !access.canManage) return NextResponse.json({ error: "گفت‌وگوها توسط سازنده بسته شده‌اند." }, { status: 409 });
  const recentCount = await prisma.discussionReply.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recentCount >= 8) return NextResponse.json({ error: "تعداد پاسخ‌های شما زیاد است؛ کمی بعد تلاش کن." }, { status: 429 });

  const result = await dbAddReply(slug, discussionId, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ reply: result.data }, { status: 201 });

  });
}
