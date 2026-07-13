import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { decodeSlug } from "@/lib/slugify";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { creatorId: true, stopRequests: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!campaign) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (campaign.creatorId !== userId) return NextResponse.json({ error: "اجازه مشاهده این درخواست را نداری." }, { status: 403 });
  return NextResponse.json({ request: campaign.stopRequests[0] ?? null });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("campaign-stop-request", userId, { limit: 5, windowSeconds: 60 * 60 });
  if (limited) return limited;
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { reason?: string; refundDecision?: string };
  const reason = String(body.reason ?? "").trim().slice(0, 1200);
  if (reason.length < 20) return NextResponse.json({ error: "دلیل توقف را حداقل در ۲۰ نویسه توضیح بده." }, { status: 400 });
  const refundDecision = ["review", "refund_all", "settle_collected"].includes(String(body.refundDecision)) ? String(body.refundDecision) : "review";

  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, slug: true, title: true, creatorId: true, lifecycleStatus: true } });
  if (!campaign) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (campaign.creatorId !== userId) return NextResponse.json({ error: "فقط سازنده می‌تواند درخواست توقف بدهد." }, { status: 403 });
  if (!["active", "paused"].includes(campaign.lifecycleStatus)) return NextResponse.json({ error: "این همراهی در وضعیتی نیست که بتوان آن را متوقف کرد." }, { status: 409 });

  const stopRequest = await prisma.$transaction(async (tx) => {
    const existing = await tx.campaignStopRequest.findFirst({ where: { campaignId: campaign.id, status: "pending" } });
    if (existing) return existing;
    const created = await tx.campaignStopRequest.create({ data: { campaignId: campaign.id, requestedById: userId, reason, refundDecision } });
    await tx.campaign.update({ where: { id: campaign.id }, data: { lifecycleStatus: "stop_requested", paymentEnabled: false } });
    return created;
  });

  const supporterIds = await prisma.payment.findMany({ where: { campaignId: campaign.id, status: "success", userId: { not: null } }, distinct: ["userId"], select: { userId: true } });
  await Promise.all(supporterIds.flatMap((supporter) => supporter.userId ? [dbCreateNotification({ userId: supporter.userId, type: "campaign_stop_requested", title: "دریافت حمایت جدید متوقف شد", body: `درخواست توقف «${campaign.title}» در حال بررسی است. نتیجه بازپرداخت از همین مسیر اعلام می‌شود.`, entityType: "campaign", entitySlug: campaign.slug, targetHref: `/hamrahi/${encodeURIComponent(campaign.slug)}` })] : []));

  return NextResponse.json({ ok: true, request: stopRequest });
}
