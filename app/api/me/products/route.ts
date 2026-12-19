import { NextResponse } from "next/server";
import { Prisma, ReviewStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { normalizeProductBadges, resolveProductCover, resolveProductIcon, textValue, type PublicProductMetadata } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";


const legacyMyProductSelect = {
  id: true,
  slug: true,
  title: true,
  tagline: true,
  description: true,
  kind: true,
  category: true,
  stage: true,
  status: true,
  priceLabel: true,
  priceNote: true,
  website: true,
  demoUrl: true,
  videoUrl: true,
  coverImage: true,
  gallery: true,
  tags: true,
  contact: true,
  reactionCount: true,
  saveCount: true,
  followCount: true,
  metadata: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

function stringListFromUnknown(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean);
}

function recordFromUnknown(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const draftsOnly = search.get("draftsOnly") === "true";
  const requestedWorkspaceId = search.get("workspaceId")?.trim() || null;
  const selectedSlug = search.get("slug")?.trim() || undefined;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json(
    { products: [], loggedIn: false, ...(draftsOnly ? { message: "برای مشاهده پیش‌نویس‌ها ابتدا وارد حساب کاربری شو." } : {}) },
    { status: draftsOnly ? 401 : 200 },
  );
  if (draftsOnly && !requestedWorkspaceId) return NextResponse.json(
    { message: "برای دریافت پیش‌نویس‌ها، هویت منتشرکننده را مشخص کن." }, { status: 400 },
  );
  let rows: Prisma.ProductGetPayload<{ select: typeof legacyMyProductSelect }>[];
  let resolvedWorkspaceId: string | null = null;
  try {
    const activeMembership = requestedWorkspaceId
      ? await getWorkspaceMembership(userId, requestedWorkspaceId)
      : await getActiveWorkspaceForUser(userId);

    if (!activeMembership || activeMembership.status !== "active" || activeMembership.workspace.status !== "active") {
      return NextResponse.json({ products: [], loggedIn: true, message: "به این هویت دسترسی نداری." }, { status: 403 });
    }
    if (!canManageWorkspaceContent(activeMembership.role)) {
      return NextResponse.json({ products: [], loggedIn: true, message: "سطح دسترسی تو اجازه مدیریت محصولات این هویت را نمی‌دهد." }, { status: 403 });
    }

    resolvedWorkspaceId = activeMembership.workspace.id;
    rows = await prisma.product.findMany({
      where: { status: draftsOnly ? ReviewStatus.draft : { not: ReviewStatus.removed }, OR: [
        { ownerWorkspaceId: activeMembership.workspace.id },
        ...(activeMembership.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : []),
      ], ...(selectedSlug ? { slug: selectedSlug } : {}) },
      orderBy: draftsOnly ? [{ updatedAt: "desc" }, { createdAt: "desc" }] : { createdAt: "desc" },
      select: legacyMyProductSelect,
    });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    if (requestedWorkspaceId) {
      return NextResponse.json(
        { products: [], loggedIn: true, code: "WORKSPACE_SCHEMA_PENDING", message: "اطلاعات این هویت هنوز با نسخه جدید هماهنگ نشده است." },
        { status: 503 },
      );
    }
    console.warn("[me:products] workspace schema unavailable; using legacy creator ownership");
    rows = await prisma.product.findMany({
      where: { creatorId: userId, status: draftsOnly ? ReviewStatus.draft : { not: ReviewStatus.removed }, ...(selectedSlug ? { slug: selectedSlug } : {}) },
      orderBy: draftsOnly ? [{ updatedAt: "desc" }, { createdAt: "desc" }] : { createdAt: "desc" },
      select: legacyMyProductSelect,
    });
  }

  if (draftsOnly) return NextResponse.json({
    loggedIn: true,
    workspaceId: resolvedWorkspaceId,
    products: rows.map((product) => ({
      slug: product.slug,
      title: product.title?.trim() || "پیش‌نویس بدون عنوان",
      status: product.status,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });

  const ids = rows.map((r) => r.id);
  const slugs = rows.map((r) => r.slug);

  // آمار واقعیِ مدیریتی: تعداد گفت‌وگوها + حمایت/دنبال‌کننده‌های واقعی
  const [discCounts, interCounts] = await Promise.all([
    ids.length
      ? prisma.discussion.groupBy({ by: ["productId"], where: { productId: { in: ids } }, _count: { _all: true } })
      : Promise.resolve([] as Array<{ productId: string | null; _count: { _all: number } }>),
    slugs.length
      ? prisma.entityInteraction.groupBy({ by: ["slug", "type"], where: { entityType: "product", slug: { in: slugs } }, _count: { _all: true } })
      : Promise.resolve([] as Array<{ slug: string; type: string; _count: { _all: number } }>),
  ]);

  const discMap = new Map(discCounts.map((d) => [d.productId, d._count._all]));
  const supMap = new Map<string, number>();
  const folMap = new Map<string, number>();
  const voteMap = new Map<string, number>();
  for (const i of interCounts) {
    if (i.type === "support") supMap.set(i.slug, i._count._all);
    if (i.type === "follow") folMap.set(i.slug, i._count._all);
    if (i.type === "vote") voteMap.set(i.slug, i._count._all);
  }

  return NextResponse.json({
    loggedIn: true,
    workspaceId: resolvedWorkspaceId,
    products: rows.map((p) => {
      const meta = (p.metadata ?? {}) as PublicProductMetadata & { stage?: unknown; tags?: unknown; platform?: unknown; language?: unknown; accessModel?: unknown; videoUrl?: unknown; badges?: unknown; relatedProducts?: unknown; updates?: unknown; features?: unknown; suitableFor?: unknown; problem?: unknown; solution?: unknown; competitiveAdvantage?: unknown; businessModel?: unknown; targetMarkets?: unknown; faq?: unknown; relatedLinks?: unknown; documents?: unknown; engagement?: unknown; publishMode?: unknown; launchDecision?: unknown; scheduledApprovalAt?: unknown; scheduledAt?: unknown; launchAt?: unknown; iconImageName?: unknown; coverImageName?: unknown; demoUrl?: unknown; email?: unknown; phone?: unknown; telegram?: unknown; socialNetwork?: unknown; socialUrl?: unknown; reviewNote?: unknown; editReason?: unknown; needsEditNote?: unknown };
      const contact = recordFromUnknown(p.contact);
      const engagement = recordFromUnknown(meta.engagement);
      const gallery = Array.isArray(p.gallery) ? p.gallery : Array.isArray(meta.gallery) ? meta.gallery : [];
      return {
        slug: p.slug,
        title: p.title,
        tagline: p.tagline,
        shortDescription: textValue(meta.shortDescription ?? meta.heroDescription ?? meta.summary),
        description: p.description,
        kind: p.kind,
        category: p.category,
        stage: p.stage ?? textValue(meta.stage),
        status: p.status,
        updatedAt: p.updatedAt.toISOString(),
        needsEditNote: textValue(meta.needsEditNote ?? meta.editReason ?? meta.reviewNote),
        rejectionReason: p.status === ReviewStatus.rejected ? textValue((meta as Record<string, unknown>).rejectionReason ?? meta.reviewNote ?? meta.needsEditNote) : "",
        tags: stringListFromUnknown(p.tags ?? meta.tags),
        reactionCount: p.reactionCount,
        saveCount: p.saveCount,
        discussionCount: discMap.get(p.id) ?? 0,
        supportCount: supMap.get(p.slug) ?? 0,
        followerCount: folMap.get(p.slug) ?? p.followCount,
        voteCount: voteMap.get(p.slug) ?? 0,
        cover: resolveProductCover(p.coverImage, p.gallery, meta),
        coverImageUrl: resolveProductCover(p.coverImage, p.gallery, meta),
        coverImageName: textValue(meta.coverImageName),
        icon: resolveProductIcon(meta),
        iconImageUrl: resolveProductIcon(meta),
        iconImageName: textValue(meta.iconImageName),
        website: p.website ?? "",
        demoUrl: p.demoUrl ?? textValue(meta.demoUrl),
        platform: textValue(meta.platform),
        language: textValue(meta.language),
        accessModel: textValue(meta.accessModel),
        launchAt: textValue(meta.launchAt),
        launchDecision: textValue(meta.launchDecision),
        scheduledApprovalAt: textValue(meta.scheduledApprovalAt),
        scheduledAt: textValue(meta.scheduledAt),
        price: p.priceLabel ?? "",
        priceNote: p.priceNote ?? "",
        problem: textValue(meta.problem),
        solution: textValue(meta.solution),
        competitiveAdvantage: textValue(meta.competitiveAdvantage),
        businessModel: textValue(meta.businessModel),
        targetMarkets: textValue(meta.targetMarkets),
        features: stringListFromUnknown(meta.features),
        suitableFor: stringListFromUnknown(meta.suitableFor),
        faq: Array.isArray(meta.faq) ? meta.faq : [],
        relatedLinks: textValue(meta.relatedLinks),
        documents: Array.isArray(meta.documents) ? meta.documents : [],
        contactMethods: stringListFromUnknown(contact.methods),
        email: textValue(contact.email),
        telegram: textValue(contact.telegram ?? contact.socialUrl),
        socialNetwork: textValue(contact.socialNetwork ?? meta.socialNetwork),
        socialUrl: textValue(contact.socialUrl ?? contact.telegram ?? meta.socialUrl ?? meta.telegram),
        phone: textValue(contact.phone),
        purchaseUrl: textValue(contact.purchaseUrl),
        allowVotes: typeof engagement.allowVotes === "boolean" ? engagement.allowVotes : true,
        allowDiscussions: typeof engagement.allowDiscussions === "boolean" ? engagement.allowDiscussions : true,
        allowSupport: typeof engagement.allowSupport === "boolean" ? engagement.allowSupport : false,
        publishMode: textValue(meta.publishMode) || "review",
        videoUrl: p.videoUrl ?? textValue(meta.videoUrl),
        videoFileUrl: p.videoUrl ?? textValue(meta.videoUrl),
        gallery,
        galleryUrls: gallery.map((item) => textValue((item as Record<string, unknown>).src ?? (item as Record<string, unknown>).url)).filter(Boolean),
        galleryNames: gallery.map((item, index) => textValue((item as Record<string, unknown>).title ?? (item as Record<string, unknown>).name) || `تصویر ${index + 1}`),
        badges: normalizeProductBadges(meta.badges, p.tags),
        updates: Array.isArray(meta.updates) ? meta.updates : [],
        relatedProducts: Array.isArray(meta.relatedProducts) ? meta.relatedProducts.map((x) => typeof x === "string" ? x : (x && typeof x === "object" ? String((x as { slug?: unknown; title?: unknown; name?: unknown }).slug ?? (x as { title?: unknown }).title ?? (x as { name?: unknown }).name ?? "") : "")).filter(Boolean) : [],
        createdAt: p.createdAt.toISOString(),
      };
    }),
  });
}
