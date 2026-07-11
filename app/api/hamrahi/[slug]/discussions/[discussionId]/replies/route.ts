import { NextResponse } from "next/server";
import { dbAddReply } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

// پاسخ به گفت‌وگوی یک همراهی (سازندهٔ همراهی از داشبورد پاسخ می‌دهد).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; discussionId: string }> },
) {
  const { slug, discussionId } = await params;
  const body = (await request.json().catch(() => ({}))) as { text?: string; user?: string; role?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت پاسخ ابتدا وارد شو." }, { status: 401 });
  const text = String(body.text ?? "").trim();
  if (text.length < 2 || text.length > 1000) return NextResponse.json({ error: "پاسخ باید بین ۲ تا ۱۰۰۰ نویسه باشد." }, { status: 400 });
  const discussion = await prisma.discussion.findFirst({ where: { id: discussionId, campaign: { slug: decodeSlug(slug) } }, select: { campaign: { select: { creatorId: true, discussionsClosed: true } } } });
  if (!discussion) return NextResponse.json({ error: "گفت‌وگو پیدا نشد." }, { status: 404 });
  if (discussion.campaign?.discussionsClosed && discussion.campaign.creatorId !== userId) return NextResponse.json({ error: "گفت‌وگوها توسط سازنده بسته شده‌اند." }, { status: 409 });
  const recentCount = await prisma.discussionReply.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recentCount >= 8) return NextResponse.json({ error: "تعداد پاسخ‌های شما زیاد است؛ کمی بعد تلاش کن." }, { status: 429 });

  const result = await dbAddReply(slug, discussionId, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ reply: result.data }, { status: 201 });
}
