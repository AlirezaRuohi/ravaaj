import { NextResponse } from "next/server";
import { Prisma, ReviewStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

const PUBLIC_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const HIDDEN_STATUSES: ReviewStatus[] = [ReviewStatus.rejected, ReviewStatus.removed];

type ConnectionKind = "product" | "campaign";
type JsonRecord = Record<string, unknown>;

type Actor = {
  userId: string | null;
  isAdmin: boolean;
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

function withoutNeedSlug(value: unknown): JsonRecord {
  const meta = asRecord(value);
  delete meta.needSlug;
  return meta;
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
  return { userId, isAdmin: Boolean(admin) };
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
    },
  });
  if (!need) return null;

  const isPublic = PUBLIC_STATUSES.includes(need.status) && metadataIsPublic(need.metadata);
  const isOwner = Boolean(actor.userId && need.authorUserId === actor.userId);
  if (!isPublic && !isOwner && !actor.isAdmin) return null;
  return need;
}

function removeProductReference(metaValue: unknown, productSlug: string): JsonRecord {
  const meta = asRecord(metaValue);
  const relatedProducts = Array.isArray(meta.relatedProducts)
    ? meta.relatedProducts.filter((item) => {
        if (typeof item === "string") return item.trim() !== productSlug;
        return text(asRecord(item).slug) !== productSlug;
      })
    : meta.relatedProducts;
  const relatedProductSlugs = stringList(meta.relatedProductSlugs).filter((slug) => slug !== productSlug);

  return {
    ...meta,
    ...(Array.isArray(meta.relatedProducts) ? { relatedProducts } : {}),
    ...(Array.isArray(meta.relatedProductSlugs) ? { relatedProductSlugs } : {}),
  };
}

function canManageConnection(actor: Actor, needAuthorId: string | null, creatorId: string | null): boolean {
  return actor.isAdmin || Boolean(actor.userId && (actor.userId === creatorId || actor.userId === needAuthorId));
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
            creator: { select: { name: true, username: true } },
          },
        })
      : [],
    kind !== "campaign"
      ? prisma.product.findMany({
          where: {
            ...(actor.isAdmin ? {} : { creatorId: actor.userId ?? "__none__" }),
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
          },
        })
      : [],
    kind !== "product"
      ? prisma.campaign.findMany({
          where: {
            ...(actor.isAdmin ? {} : { creatorId: actor.userId ?? "__none__" }),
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
        ownerName: product.creatorName ?? null,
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
        ownerName: campaign.creator?.name ?? campaign.creator?.username ?? null,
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
      ownerName: product.creatorName ?? null,
      canManage: canManageConnection(actor, need.authorUserId, product.creatorId),
      canEdit: actor.isAdmin || Boolean(actor.userId && actor.userId === product.creatorId),
    })),
    connectedCampaigns: connectedCampaigns.map((campaign) => ({
      kind: "campaign" as const,
      slug: campaign.slug,
      title: campaign.title,
      subtitle: campaign.summary ?? campaign.description?.slice(0, 120) ?? campaign.type ?? "همراهی متصل",
      status: campaign.status,
      statusLabel: statusLabel(campaign.status),
      isPublic: PUBLIC_STATUSES.includes(campaign.status),
      ownerName: campaign.creator?.name ?? campaign.creator?.username ?? null,
      canManage: canManageConnection(actor, need.authorUserId, campaign.creatorId),
      canEdit: actor.isAdmin || Boolean(actor.userId && actor.userId === campaign.creatorId),
    })),
    permissions: {
      isAdmin: actor.isAdmin,
      isNeedOwner: Boolean(actor.userId && actor.userId === need.authorUserId),
    },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const actor = await getActor();
  if (!actor.userId && !actor.isAdmin) return NextResponse.json({ message: "برای افزودن مورد ابتدا وارد شو." }, { status: 401 });

  const { slug } = await params;
  const need = await getNeedForActor(slug, actor);
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد یا اجازه دسترسی نداری." }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; entitySlug?: unknown };
  const kind = body.kind === "product" || body.kind === "campaign" ? body.kind : null;
  const entitySlug = text(body.entitySlug);
  if (!kind || !entitySlug) return NextResponse.json({ message: "مورد انتخابی معتبر نیست." }, { status: 400 });

  if (kind === "product") {
    const product = await prisma.product.findUnique({
      where: { slug: entitySlug },
      select: { creatorId: true, status: true, metadata: true },
    });
    if (!product) return NextResponse.json({ message: "محصول پیدا نشد." }, { status: 404 });
    if (!actor.isAdmin && product.creatorId !== actor.userId) {
      return NextResponse.json({ message: "فقط محصول‌های خودت را می‌توانی انتخاب کنی." }, { status: 403 });
    }
    if (HIDDEN_STATUSES.includes(product.status)) return NextResponse.json({ message: "این محصول قابل اتصال نیست." }, { status: 400 });

    const metadata = asRecord(product.metadata);
    const currentNeedSlug = text(metadata.needSlug);
    if (currentNeedSlug && currentNeedSlug !== need.slug) {
      return NextResponse.json({ message: "این محصول به نیاز دیگری متصل است." }, { status: 409 });
    }

    await prisma.product.update({
      where: { slug: entitySlug },
      data: { metadata: { ...metadata, needSlug: need.slug } as Prisma.InputJsonValue },
    });

    return NextResponse.json({
      ok: true,
      isPublic: PUBLIC_STATUSES.includes(product.status),
      message: PUBLIC_STATUSES.includes(product.status)
        ? "محصول به این نیاز اضافه شد."
        : "محصول اضافه شد و بعد از انتشار در صفحه عمومی دیده می‌شود.",
    });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { slug: entitySlug },
    select: { creatorId: true, status: true, needId: true, metadata: true },
  });
  if (!campaign) return NextResponse.json({ message: "همراهی پیدا نشد." }, { status: 404 });
  if (!actor.isAdmin && campaign.creatorId !== actor.userId) {
    return NextResponse.json({ message: "فقط همراهی‌های خودت را می‌توانی انتخاب کنی." }, { status: 403 });
  }
  if (HIDDEN_STATUSES.includes(campaign.status)) return NextResponse.json({ message: "این همراهی قابل اتصال نیست." }, { status: 400 });

  const metadata = asRecord(campaign.metadata);
  const metadataNeedSlug = text(metadata.needSlug);
  if ((campaign.needId && campaign.needId !== need.id) || (metadataNeedSlug && metadataNeedSlug !== need.slug)) {
    return NextResponse.json({ message: "این همراهی به نیاز دیگری متصل است." }, { status: 409 });
  }

  await prisma.campaign.update({
    where: { slug: entitySlug },
    data: {
      needId: need.id,
      metadata: { ...metadata, needSlug: need.slug } as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({
    ok: true,
    isPublic: PUBLIC_STATUSES.includes(campaign.status),
    message: PUBLIC_STATUSES.includes(campaign.status)
      ? "همراهی به این نیاز اضافه شد."
      : "همراهی اضافه شد و بعد از انتشار در صفحه عمومی دیده می‌شود.",
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const actor = await getActor();
  if (!actor.userId && !actor.isAdmin) return NextResponse.json({ message: "برای مدیریت اتصال ابتدا وارد شو." }, { status: 401 });

  const { slug } = await params;
  const need = await getNeedForActor(slug, actor);
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد یا اجازه دسترسی نداری." }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; entitySlug?: unknown };
  const kind = body.kind === "product" || body.kind === "campaign" ? body.kind : null;
  const entitySlug = text(body.entitySlug);
  if (!kind || !entitySlug) return NextResponse.json({ message: "مورد انتخابی معتبر نیست." }, { status: 400 });

  if (kind === "product") {
    const product = await prisma.product.findUnique({
      where: { slug: entitySlug },
      select: { creatorId: true, metadata: true },
    });
    if (!product) return NextResponse.json({ message: "محصول پیدا نشد." }, { status: 404 });
    if (!canManageConnection(actor, need.authorUserId, product.creatorId)) {
      return NextResponse.json({ message: "اجازه جداکردن این محصول را نداری." }, { status: 403 });
    }

    const productMeta = asRecord(product.metadata);
    const needMetadata = asRecord(need.metadata);
    const explicitlyLinked = [
      ...relationSlugs(needMetadata.relatedProducts),
      ...stringList(needMetadata.relatedProductSlugs),
    ].includes(entitySlug);
    const metadataLinked = text(productMeta.needSlug) === need.slug;
    if (!explicitlyLinked && !metadataLinked) {
      return NextResponse.json({ message: "این محصول به این نیاز متصل نیست." }, { status: 409 });
    }

    const needMeta = removeProductReference(need.metadata, entitySlug);
    const productMetaWithoutNeed = withoutNeedSlug(productMeta);

    await prisma.$transaction(async (tx) => {
      if (text(productMeta.needSlug) === need.slug) {
        await tx.product.update({
          where: { slug: entitySlug },
          data: { metadata: productMetaWithoutNeed as Prisma.InputJsonValue },
        });
      }
      await tx.need.update({
        where: { id: need.id },
        data: { metadata: needMeta as Prisma.InputJsonValue },
      });
    });

    return NextResponse.json({ ok: true, message: "محصول از این نیاز جدا شد." });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { slug: entitySlug },
    select: { creatorId: true, needId: true, metadata: true },
  });
  if (!campaign) return NextResponse.json({ message: "همراهی پیدا نشد." }, { status: 404 });
  if (!canManageConnection(actor, need.authorUserId, campaign.creatorId)) {
    return NextResponse.json({ message: "اجازه جداکردن این همراهی را نداری." }, { status: 403 });
  }

  const metadata = asRecord(campaign.metadata);
  const metadataLinked = text(metadata.needSlug) === need.slug;
  const relationLinked = campaign.needId === need.id;
  if (!metadataLinked && !relationLinked) {
    return NextResponse.json({ message: "این همراهی به این نیاز متصل نیست." }, { status: 409 });
  }

  const metadataWithoutNeed = withoutNeedSlug(metadata);
  await prisma.campaign.update({
    where: { slug: entitySlug },
    data: {
      ...(campaign.needId === need.id ? { needId: null } : {}),
      ...(text(metadata.needSlug) === need.slug
        ? { metadata: metadataWithoutNeed as Prisma.InputJsonValue }
        : {}),
    },
  });

  return NextResponse.json({ ok: true, message: "همراهی از این نیاز جدا شد." });
}
