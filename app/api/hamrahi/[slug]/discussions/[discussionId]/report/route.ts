import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { dbGetCampaignAccess } from "@/lib/data/campaign-access";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-discussion-report", identifier: userId, limit: 12, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const { slug, discussionId } = await params;
  const access = await dbGetCampaignAccess(slug, { userId });
  if (!access.canView) return NextResponse.json({ error: "همراهی در دسترس نیست." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { reason?: string; note?: string };
  const reason = String(body.reason ?? "").trim();
  if (!reason) return NextResponse.json({ error: "دلیل گزارش را انتخاب کن." }, { status: 400 });
  const discussion = await prisma.discussion.findFirst({ where: { id: discussionId, campaign: { slug: decodeSlug(slug) } }, select: { id: true, userId: true } });
  if (!discussion) return NextResponse.json({ error: "گفت‌وگو پیدا نشد." }, { status: 404 });
  if (discussion.userId === userId) return NextResponse.json({ error: "نمی‌توانی گفت‌وگوی خودت را گزارش کنی." }, { status: 400 });
  try {
    await prisma.$transaction([
      prisma.discussionReport.create({ data: { discussionId, reporterId: userId, reason: reason.slice(0, 80), note: String(body.note ?? "").trim().slice(0, 600) || null } }),
      prisma.discussion.update({ where: { id: discussionId }, data: { reportCount: { increment: 1 } }, select: { id: true } }),
    ]);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") return NextResponse.json({ error: "این گفت‌وگو را قبلاً گزارش کرده‌ای." }, { status: 409 });
    throw error;
  }
  return NextResponse.json({ ok: true });

  });
}
