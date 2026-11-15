import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { ReviewStatus, WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { queueOrApplyNeedConnection } from "@/lib/data/need-connections";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const PUBLIC_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const HIDDEN_STATUSES: ReviewStatus[] = [ReviewStatus.rejected, ReviewStatus.removed];

type ConnectionKind = "product" | "campaign";
type JsonRecord = Record<string, unknown>;

type Actor = {
  userId: string | null;
  isAdmin: boolean;
  contentWorkspaceIds: string[];
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as JsonRecord) }
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

function relationSlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      return text(asRecord(item).slug);
    })
    .filter(Boolean);
}

function metadataIsPublic(value: unknown): boolean {
  return asRecord(value).allowPublic !== false;
}

function statusLabel(status: ReviewStatus): string {
  const labels: Record<ReviewStatus, string> = {
    draft: "پیش‌نویس",
    pending_review: "در انتظار بررسی",
    needs_edit: "نیازمند اصلاح",
    approved: "تأییدشده",
    published: "منتشرشده",
    paused: "متوقف‌شده",
    rejected: "ردشده",
    removed: "حذف‌شده",
  };
  return labels[status];
}

async function getActor(): Promise<Actor> {
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const memberships = userId
    ? await prisma.workspaceMember.findMany({
        where: {
          userId,
          status: "active",
          role: { in: [WorkspaceMemberRole.owner, WorkspaceMemberRole.admin, WorkspaceMemberRole.content] },
          workspace: { status: "active" },
        },
        select: { workspaceId: true },
      })
    : [];
  return { userId, isAdmin: Boolean(admin), contentWorkspaceIds: memberships.map((item) => item.workspaceId) };
}

async function getNeedForActor(rawSlug: string, actor: Actor) {
  const slug = decodeSlug(rawSlug);
  const need = await prisma.need.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      metadata: true,
      authorUserId: true,
      ownerWorkspaceId: true,
      createdByUserId: true,
    },
  });
  if (!need) return null;

  const isPublic = PUBLIC_STATUSES.includes(need.status) && metadataIsPublic(need.metadata);
  const isOwner = Boolean(actor.userId && (need.authorUserId === actor.userId || (need.ownerWorkspaceId && actor.contentWorkspaceIds.includes(need.ownerWorkspaceId))));
  if (!isPublic && !isOwner && !actor.isAdmin) return null;
  return need;
}

function canManageConnection(
  actor: Actor,
  needAuthorId: string | null,
  needWorkspaceId: string | null,
  entityCreatorId: string | null,
  entityWorkspaceId: string | null,
): boolean {
  return actor.isAdmin || Boolean(actor.userId && (
    actor.userId === entityCreatorId
    || actor.userId === needAuthorId
    || Boolean(entityWorkspaceId && actor.contentWorkspaceIds.includes(entityWorkspaceId))
    || Boolean(needWorkspaceId && actor.contentWorkspaceIds.includes(needWorkspaceId))
  ));
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const actor = await getActor();
  if (!actor.userId && !actor.isAdmin) {
    return NextResponse.json({ message: "برای ادامه ابتدا وارد حساب شو." }, { status: 401 });
  }

  const { slug } = await params;
  const need = await getNeedForActor(slug, actor);
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد یا اجازه دسترسی نداری." }, { status: 404 });

  const kindParam = new URL(request.url).searchParams.get("kind");
  const kind: ConnectionKind | null = kindParam === "product" || kindParam === "campaign" ? kindParam : null;
  const needMeta = asRecord(need.metadata);
  const explicitProductSlugs = [...new Set([
    ...relationSlugs(needMeta.relatedProducts),
    ...stringList(needMeta.relatedProductSlugs),
  ])];

  const [connectedProducts, connectedCampaigns, products, campaigns] = await Promise.all([
    kind !== "campaign"
      ? prisma.product.findMany({
          where: {
            status: { not: ReviewStatus.removed },
            OR: [
              { metadata: { path: ["needSlug"], equals: need.slug } },
              ...(explicitProductSlugs.length ? [{ slug: { in: explicitProductSlugs } }] : []),
            ],
          },
          orderBy: { updatedAt: "desc" },
          select: {
            slug: true,
            title: true,
            tagline: true,
            category: true,
            status: true,
            creatorId: true,
            creatorName: true,
            ownerWorkspaceId: true,
            ownerWorkspace: { select: { displayName: true } },
          },
        })
      : [],
    kind !== "product"
      ? prisma.campaign.findMany({
          where: {
            status: { not: ReviewStatus.removed },
            OR: [
              { needId: need.id },
              { metadata: { path: ["needSlug"], equals: need.slug } },
            ],
          },
          orderBy: { updatedAt: "desc" },
          select: {
            slug: true,
            title: true,
            summary: true,
            description: true,
            type: true,
            status: true,
            creatorId: true,
            ownerWorkspaceId: true,
            ownerWorkspace: { select: { displayName: true } },
            creator: { select: { name: true, username: true } },
          },
        })
      : [],
    kind !== "campaign"
      ? prisma.product.findMany({
          where: {
            ...(actor.isAdmin
              ? {}
              : {
                  OR: [
                    { creatorId: actor.userId ?? "__none__" },
                    ...(actor.contentWorkspaceIds.length ? [{ ownerWorkspaceId: { in: actor.contentWorkspaceIds } }] : []),
                  ],
                }),
            status: { notIn: HIDDEN_STATUSES },
          },
          orderBy: { updatedAt: "desc" },
          take: actor.isAdmin ? 100 : 50,
          select: {
            slug: true,
            title: true,
            tagline: true,
            category: true,
            status: true,
            metadata: true,
            creatorId: true,
            creatorName: true,
            ownerWorkspaceId: true,
            ownerWorkspace: { select: { displayName: true } },
          },
        })
      : [],
    kind !== "product"
      ? prisma.campaign.findMany({
          where: {
            ...(actor.isAdmin
              ? {}
              : {
                  OR: [
                    { creatorId: actor.userId ?? "__none__" },
                    ...(actor.contentWorkspaceIds.length ? [{ ownerWorkspaceId: { in: actor.contentWorkspaceIds } }] : []),
                  ],
                }),
            status: { notIn: HIDDEN_STATUSES },
          },
          orderBy: { updatedAt: "desc" },
          take: actor.isAdmin ? 100 : 50,
          select: {
            slug: true,
            title: true,
            summary: true,
            description: true,
            type: true,
            status: true,
            needId: true,
            metadata: true,
            creatorId: true,
            ownerWorkspaceId: true,
            ownerWorkspace: { select: { displayName: true } },
            creator: { select: { name: true, username: true } },
          },
        })
      : [],
  ]);

  const connectedProductSlugs = new Set(connectedProducts.map((item) => item.slug));
  const connectedCampaignSlugs = new Set(connectedCampaigns.map((item) => item.slug));

  const productOptions = products
    .map((product) => {
      const meta = asRecord(product.metadata);
      const linkedNeedSlug = text(meta.needSlug);
      const linkedToCurrentNeed = linkedNeedSlug === need.slug || explicitProductSlugs.includes(product.slug);
      const linkedToAnotherNeed = Boolean(linkedNeedSlug) && !linkedToCurrentNeed;
      return {
        kind: "product" as const,
        slug: product.slug,
        title: product.title,
        subtitle: product.tagline ?? product.category ?? "محصول ثبت‌شده",
        status: product.status,
        statusLabel: statusLabel(product.status),
        isPublic: PUBLIC_STATUSES.includes(product.status),
        ownerName: product.ownerWorkspace?.displayName ?? product.creatorName ?? null,
        linkedToCurrentNeed,
        linkedToAnotherNeed,
      };
    })
    .filter((item) => !item.linkedToCurrentNeed && !item.linkedToAnotherNeed && !connectedProductSlugs.has(item.slug));

  const campaignOptions = campaigns
    .map((campaign) => {
      const meta = asRecord(campaign.metadata);
      const metadataNeedSlug = text(meta.needSlug);
      const linkedToCurrentNeed = campaign.needId === need.id || metadataNeedSlug === need.slug;
      const linkedToAnotherNeed = Boolean(campaign.needId && campaign.needId !== need.id)
        || Boolean(metadataNeedSlug && metadataNeedSlug !== need.slug);
      return {
        kind: "campaign" as const,
        slug: campaign.slug,
        title: campaign.title,
        subtitle: campaign.summary ?? campaign.description?.slice(0, 120) ?? campaign.type ?? "همراهی ثبت‌شده",
        status: campaign.status,
        statusLabel: statusLabel(campaign.status),
        isPublic: PUBLIC_STATUSES.includes(campaign.status),
        ownerName: campaign.ownerWorkspace?.displayName ?? campaign.creator?.name ?? campaign.creator?.username ?? null,
        linkedToCurrentNeed,
        linkedToAnotherNeed,
      };
    })
    .filter((item) => !item.linkedToCurrentNeed && !item.linkedToAnotherNeed && !connectedCampaignSlugs.has(item.slug));

  return NextResponse.json({
    need: { slug: need.slug, title: need.title },
    products: productOptions,
    campaigns: campaignOptions,
    connectedProducts: connectedProducts.map((product) => ({
      kind: "product" as const,
      slug: product.slug,
      title: product.title,
      subtitle: product.tagline ?? product.category ?? "محصول مرتبط",
      status: product.status,
      statusLabel: statusLabel(product.status),
      isPublic: PUBLIC_STATUSES.includes(product.status),
      ownerName: product.ownerWorkspace?.displayName ?? product.creatorName ?? null,
      canManage: canManageConnection(actor, need.authorUserId, need.ownerWorkspaceId, product.creatorId, product.ownerWorkspaceId),
      canEdit: actor.isAdmin || Boolean(actor.userId && (actor.userId === product.creatorId || Boolean(product.ownerWorkspaceId && actor.contentWorkspaceIds.includes(product.ownerWorkspaceId)))),
    })),
    connectedCampaigns: connectedCampaigns.map((campaign) => ({
      kind: "campaign" as const,
      slug: campaign.slug,
      title: campaign.title,
      subtitle: campaign.summary ?? campaign.description?.slice(0, 120) ?? campaign.type ?? "همراهی متصل",
      status: campaign.status,
      statusLabel: statusLabel(campaign.status),
      isPublic: PUBLIC_STATUSES.includes(campaign.status),
      ownerName: campaign.ownerWorkspace?.displayName ?? campaign.creator?.name ?? campaign.creator?.username ?? null,
      canManage: canManageConnection(actor, need.authorUserId, need.ownerWorkspaceId, campaign.creatorId, campaign.ownerWorkspaceId),
      canEdit: actor.isAdmin || Boolean(actor.userId && (actor.userId === campaign.creatorId || Boolean(campaign.ownerWorkspaceId && actor.contentWorkspaceIds.includes(campaign.ownerWorkspaceId)))),
    })),
    permissions: {
      isAdmin: actor.isAdmin,
      isNeedOwner: Boolean(actor.userId && (actor.userId === need.authorUserId || Boolean(need.ownerWorkspaceId && actor.contentWorkspaceIds.includes(need.ownerWorkspaceId)))),
    },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const actor = await getActor();
  if (!actor.userId && !actor.isAdmin) return NextResponse.json({ message: "برای افزودن مورد ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-connection-write", identifier: actor.userId ?? getClientIp(request), limit: 40, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const { slug } = await params;
  const need = await getNeedForActor(slug, actor);
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد یا اجازه دسترسی نداری." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; entitySlug?: unknown };
  const kind = body.kind === "product" || body.kind === "campaign" ? body.kind : null;
  const entitySlug = text(body.entitySlug);
  if (!kind || !entitySlug) return NextResponse.json({ message: "مورد انتخابی معتبر نیست." }, { status: 400 });
  const requestedByUserId = actor.userId ?? need.createdByUserId ?? need.authorUserId;
  if (!requestedByUserId) return NextResponse.json({ message: "کاربر درخواست‌کننده مشخص نیست." }, { status: 400 });
  const result = await queueOrApplyNeedConnection(need.slug, { operation: "connect", kind, entitySlug, requestedByUserId }, { isAdmin: actor.isAdmin });
  if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
  const pendingReview = "pendingReview" in result && result.pendingReview === true;
  return NextResponse.json({
    ...result,
    message: pendingReview ? "درخواست اتصال برای بررسی ادمین ثبت شد." : "اتصال ثبت شد.",
  }, { status: pendingReview ? 202 : 200 });

  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const actor = await getActor();
  if (!actor.userId && !actor.isAdmin) return NextResponse.json({ message: "برای مدیریت اتصال ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-connection-write", identifier: actor.userId ?? getClientIp(request), limit: 40, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const { slug } = await params;
  const need = await getNeedForActor(slug, actor);
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد یا اجازه دسترسی نداری." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; entitySlug?: unknown };
  const kind = body.kind === "product" || body.kind === "campaign" ? body.kind : null;
  const entitySlug = text(body.entitySlug);
  if (!kind || !entitySlug) return NextResponse.json({ message: "مورد انتخابی معتبر نیست." }, { status: 400 });
  const requestedByUserId = actor.userId ?? need.createdByUserId ?? need.authorUserId;
  if (!requestedByUserId) return NextResponse.json({ message: "کاربر درخواست‌کننده مشخص نیست." }, { status: 400 });
  const result = await queueOrApplyNeedConnection(need.slug, { operation: "disconnect", kind, entitySlug, requestedByUserId }, { isAdmin: actor.isAdmin });
  if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
  const pendingReview = "pendingReview" in result && result.pendingReview === true;
  return NextResponse.json({
    ...result,
    message: pendingReview ? "درخواست جداسازی برای بررسی ادمین ثبت شد." : "اتصال حذف شد.",
  }, { status: pendingReview ? 202 : 200 });

  });
}
