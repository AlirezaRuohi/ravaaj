import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { decodeSlug } from "@/lib/slugify";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { persistNotificationEvent } from "@/lib/notifications/events";
import { resolveSelectedAdminRecipients } from "@/lib/notifications/business-events";

const MAX_BODY_BYTES = 8192;

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    select: { creatorId: true, ownerWorkspaceId: true, stopRequests: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!campaign) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: campaign.ownerWorkspaceId, legacyOwnerUserId: campaign.creatorId }))) return NextResponse.json({ error: "اجازه مشاهده این درخواست را نداری." }, { status: 403 });
  return NextResponse.json({ request: campaign.stopRequests[0] ?? null });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("campaign-stop-request", userId, { limit: 5, windowSeconds: 60 * 60 });
  if (limited) return limited;

  const { slug } = await params;
  const decodedSlug = decodeSlug(slug);
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { reason?: string; refundDecision?: string };
  const reason = String(body.reason ?? "").trim().slice(0, 1200);
  if (reason.length < 20) return NextResponse.json({ error: "دلیل توقف را حداقل در ۲۰ نویسه توضیح بده." }, { status: 400 });
  const refundDecision = ["review", "refund_all", "settle_collected"].includes(String(body.refundDecision))
    ? String(body.refundDecision)
    : "review";
  const campaignAccess = await prisma.campaign.findUnique({
    where: { slug: decodedSlug },
    select: { creatorId: true, ownerWorkspaceId: true },
  });
  if (!campaignAccess) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: campaignAccess.ownerWorkspaceId, legacyOwnerUserId: campaignAccess.creatorId }))) {
    return NextResponse.json({ error: "فقط اعضای مجاز تیم سازنده می‌توانند درخواست توقف بدهند." }, { status: 403 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findUnique({
      where: { slug: decodedSlug },
      select: { id: true, slug: true, title: true, creatorId: true, ownerWorkspaceId: true, lifecycleStatus: true, paymentEnabled: true },
    });
    if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };

    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-stop-request:${campaign.id}`}))`;
    const current = await tx.campaign.findUnique({
      where: { id: campaign.id },
      select: { lifecycleStatus: true, paymentEnabled: true },
    });
    if (!current || !["active", "paused"].includes(current.lifecycleStatus)) {
      const existing = await tx.campaignStopRequest.findFirst({
        where: { campaignId: campaign.id, status: "pending" },
        orderBy: { createdAt: "desc" },
      });
      if (existing) return { ok: true as const, campaign, stopRequest: existing, created: false };
      return { ok: false as const, status: 409, error: "این همراهی در وضعیتی نیست که بتوان آن را متوقف کرد." };
    }

    const existing = await tx.campaignStopRequest.findFirst({
      where: { campaignId: campaign.id, status: "pending" },
      orderBy: { createdAt: "desc" },
    });
    if (existing) return { ok: true as const, campaign, stopRequest: existing, created: false };

    const created = await tx.campaignStopRequest.create({
      data: {
        campaignId: campaign.id,
        requestedById: userId,
        reason,
        refundDecision,
        previousLifecycleStatus: current.lifecycleStatus,
        previousPaymentEnabled: current.paymentEnabled,
      },
    });
    const changed = await tx.campaign.updateMany({
      where: { id: campaign.id, lifecycleStatus: current.lifecycleStatus },
      data: { lifecycleStatus: "stop_requested", paymentEnabled: false },
    });
    if (changed.count !== 1) throw new Error("CAMPAIGN_STOP_STATE_CHANGED");
    const financeRecipients = await resolveSelectedAdminRecipients(tx, "admin.finance.review_required");
    await persistNotificationEvent(tx, {
      eventKey: `campaign-stop:${created.id}:finance-review`,
      type: "admin.finance.review_required",
      entityType: "campaign_stop_request",
      entityId: created.id,
      entitySlug: campaign.slug,
      ownerUserId: userId,
      actorUserId: userId,
      payload: {
        title: campaign.title,
        refundDecision,
        targetHref: `/admin/campaignStopRequests/${encodeURIComponent(created.id)}`,
      },
      recipients: financeRecipients,
    });
    return { ok: true as const, campaign, stopRequest: created, created: true };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }).catch((error) => {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002" || (error instanceof Error && error.message === "CAMPAIGN_STOP_STATE_CHANGED")) {
      return { ok: false as const, status: 409, error: "درخواست توقف دیگری هم‌زمان ثبت شد؛ صفحه را تازه کن." };
    }
    throw error;
  });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

  if (result.created) {
    const supporterIds = await prisma.payment.findMany({
      where: { campaignId: result.campaign.id, status: "success", userId: { not: null } },
      distinct: ["userId"],
      select: { userId: true },
    });
    await Promise.allSettled(supporterIds.flatMap((supporter) => supporter.userId ? [dbCreateNotification({
      userId: supporter.userId,
      type: "campaign_stop_requested",
      title: "دریافت حمایت جدید متوقف شد",
      body: `درخواست توقف «${result.campaign.title}» در حال بررسی است. نتیجه بازپرداخت از همین مسیر اعلام می‌شود.`,
      entityType: "campaign",
      entitySlug: result.campaign.slug,
      targetHref: `/hamrahi/${encodeURIComponent(result.campaign.slug)}`,
      dedupeKey: `campaign-stop-request:${result.stopRequest.id}:${supporter.userId}`,
    })] : []));
  }

  return NextResponse.json({ ok: true, request: result.stopRequest, existing: !result.created });

  });
}
