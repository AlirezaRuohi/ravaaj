import { Prisma, ReviewStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveProductIcon, type PublicProductMetadata } from "@/lib/data/products";

const LIVE_PRODUCT_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const ACTION_PRODUCT_STATUSES = [
  ReviewStatus.draft,
  ReviewStatus.needs_edit,
  ReviewStatus.rejected,
  ReviewStatus.paused,
] as const;

export type DashboardOverviewActionKind =
  | "draft"
  | "review-change"
  | "rejected"
  | "paused"
  | "feedback";

export type DashboardOverviewContent = {
  metrics: {
    publishedProducts: number;
    pendingReviewProducts: number;
    needsActionProducts: number;
  };
  actions: Array<{
    id: string;
    kind: DashboardOverviewActionKind;
    title: string;
    detail: string;
    href: string;
  }>;
  products: Array<{
    slug: string;
    title: string;
    icon: string;
    status: string;
    rawStatus: ReviewStatus;
    stage: string | null;
    updatedAt: string;
    supportCount: number | null;
    galleryImagesUsed: number;
    activeSpecialOffers: number | null;
    publicHref: string | null;
    manageHref: string;
    analyticsHref: string;
    growthHref: string;
  }>;
  partialErrors: {
    feedback: string | null;
    support: string | null;
    offers: string | null;
  };
};

function productWhere(input: {
  workspaceId: string;
  workspaceType: WorkspaceType;
  userId: string;
}): Prisma.ProductWhereInput {
  return {
    OR: [
      { ownerWorkspaceId: input.workspaceId },
      ...(input.workspaceType === WorkspaceType.personal
        ? [{ ownerWorkspaceId: null, creatorId: input.userId }]
        : []),
    ],
  };
}

function productStatusLabel(status: ReviewStatus) {
  if (status === ReviewStatus.published || status === ReviewStatus.approved) return "منتشرشده";
  if (status === ReviewStatus.pending_review) return "در انتظار بررسی";
  if (status === ReviewStatus.needs_edit) return "نیازمند اصلاح";
  if (status === ReviewStatus.draft) return "پیش‌نویس";
  if (status === ReviewStatus.rejected) return "ردشده";
  if (status === ReviewStatus.paused) return "متوقف‌شده";
  return status;
}

function galleryImageCount(value: Prisma.JsonValue | null) {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const urls = (value as Prisma.JsonObject).urls;
    if (Array.isArray(urls)) return urls.length;
  }
  return 0;
}

function actionForProduct(
  product: { slug: string; title: string; status: ReviewStatus },
  workspaceId: string,
) {
  const workspaceQuery = encodeURIComponent(workspaceId);
  const href = `/me?view=products&tab=action&product=${encodeURIComponent(product.slug)}&workspace=${workspaceQuery}`;

  if (product.status === ReviewStatus.needs_edit) {
    return {
      id: product.slug,
      kind: "review-change" as const,
      title: `اصلاح «${product.title}»`,
      detail: "بازبینی برای این محصول اصلاح خواسته است.",
      href,
    };
  }
  if (product.status === ReviewStatus.rejected) {
    return {
      id: product.slug,
      kind: "rejected" as const,
      title: `بررسی دوباره «${product.title}»`,
      detail: "این محصول رد شده است؛ جزئیات بازبینی را بررسی و در صورت نیاز اصلاح کن.",
      href,
    };
  }
  if (product.status === ReviewStatus.paused) {
    return {
      id: product.slug,
      kind: "paused" as const,
      title: `رسیدگی به «${product.title}»`,
      detail: "انتشار این محصول متوقف است؛ وضعیت آن را بررسی کن.",
      href,
    };
  }
  return {
    id: product.slug,
    kind: "draft" as const,
    title: `تکمیل پیش‌نویس «${product.title}»`,
    detail: "این محصول هنوز به مرحله ارسال برای بررسی نرسیده است.",
    href,
  };
}

export async function loadDashboardOverviewContent(input: {
  workspaceId: string;
  workspaceType: WorkspaceType;
  userId: string;
}): Promise<DashboardOverviewContent> {
  const { workspaceId, workspaceType, userId } = input;
  const where = productWhere({ workspaceId, workspaceType, userId });

  const [products, publishedProducts, pendingReviewProducts, needsActionProducts, actionProducts] =
    await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: {
          id: true,
          slug: true,
          title: true,
          status: true,
          stage: true,
          metadata: true,
          gallery: true,
          updatedAt: true,
        },
      }),
      prisma.product.count({
        where: { AND: [where, { status: { in: [...LIVE_PRODUCT_STATUSES] } }] },
      }),
      prisma.product.count({
        where: { AND: [where, { status: ReviewStatus.pending_review }] },
      }),
      prisma.product.count({
        where: { AND: [where, { status: { in: [...ACTION_PRODUCT_STATUSES] } }] },
      }),
      prisma.product.findMany({
        where: { AND: [where, { status: { in: [...ACTION_PRODUCT_STATUSES] } }] },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        take: 4,
        select: { slug: true, title: true, status: true },
      }),
    ]);

  const partialErrors = {
    feedback: null as string | null,
    support: null as string | null,
    offers: null as string | null,
  };

  let supportBySlug: Map<string, number> | null = new Map();
  try {
    const supportRows = products.length
      ? await prisma.entityInteraction.groupBy({
          by: ["slug"],
          where: {
            entityType: "product",
            type: "support",
            slug: { in: products.map((product) => product.slug) },
          },
          _count: { _all: true },
        })
      : [];
    supportBySlug = new Map(supportRows.map((row) => [row.slug, row._count._all]));
  } catch (error) {
    console.error("[me:dashboard-overview] support enrichment failed", { workspaceId, error });
    supportBySlug = null;
    partialErrors.support = "شمار حمایت محصولات دریافت نشد.";
  }

  let offersByProductId: Map<string, number> | null = new Map();
  try {
    const offerRows = products.length
      ? await prisma.productSpecialOffer.groupBy({
          by: ["productId"],
          where: {
            productId: { in: products.map((product) => product.id) },
            status: "active",
          },
          _count: { _all: true },
        })
      : [];
    offersByProductId = new Map(offerRows.map((row) => [row.productId, row._count._all]));
  } catch (error) {
    console.error("[me:dashboard-overview] offer usage enrichment failed", { workspaceId, error });
    offersByProductId = null;
    partialErrors.offers = "مصرف پیشنهادهای ویژه دریافت نشد.";
  }

  let feedbackAction: DashboardOverviewContent["actions"][number] | null = null;
  try {
    const [unreadFeedbackCount, latestUnreadFeedback] = await Promise.all([
      prisma.growthFeedbackResponse.count({
        where: { seenAt: null, form: { workspaceId } },
      }),
      prisma.growthFeedbackResponse.findFirst({
        where: { seenAt: null, form: { workspaceId } },
        orderBy: { createdAt: "desc" },
        select: {
          form: {
            select: {
              product: { select: { slug: true, title: true } },
            },
          },
        },
      }),
    ]);

    if (unreadFeedbackCount > 0 && latestUnreadFeedback) {
      const product = latestUnreadFeedback.form.product;
      feedbackAction = {
        id: `feedback:${product.slug}`,
        kind: "feedback",
        title: `بازخورد تازه برای «${product.title}»`,
        detail: `${unreadFeedbackCount.toLocaleString("fa-IR")} بازخورد خوانده‌نشده در این هویت داری.`,
        href: `/me/products/${encodeURIComponent(product.slug)}/growth?workspace=${encodeURIComponent(workspaceId)}`,
      };
    }
  } catch (error) {
    console.error("[me:dashboard-overview] feedback enrichment failed", { workspaceId, error });
    partialErrors.feedback = "بازخوردهای تازه دریافت نشدند.";
  }

  return {
    metrics: {
      publishedProducts,
      pendingReviewProducts,
      needsActionProducts,
    },
    actions: [
      ...actionProducts.map((product) => actionForProduct(product, workspaceId)),
      ...(feedbackAction ? [feedbackAction] : []),
    ],
    products: products.map((product) => {
      const metadata =
        product.metadata && typeof product.metadata === "object"
          ? (product.metadata as PublicProductMetadata)
          : ({} as PublicProductMetadata);
      const isPublic = LIVE_PRODUCT_STATUSES.includes(
        product.status as (typeof LIVE_PRODUCT_STATUSES)[number],
      );
      const workspaceQuery = encodeURIComponent(workspaceId);

      return {
        slug: product.slug,
        title: product.title,
        icon: resolveProductIcon(metadata),
        status: productStatusLabel(product.status),
        rawStatus: product.status,
        stage: product.stage,
        updatedAt: product.updatedAt.toISOString(),
        supportCount: supportBySlug ? supportBySlug.get(product.slug) ?? 0 : null,
        galleryImagesUsed: galleryImageCount(product.gallery),
        activeSpecialOffers: offersByProductId
          ? offersByProductId.get(product.id) ?? 0
          : null,
        publicHref: isPublic ? `/products/${encodeURIComponent(product.slug)}` : null,
        manageHref: `/me?view=products&product=${encodeURIComponent(product.slug)}&workspace=${workspaceQuery}`,
        analyticsHref: `/me/revenue/insights/${encodeURIComponent(product.slug)}?workspace=${workspaceQuery}`,
        growthHref: `/me/products/${encodeURIComponent(product.slug)}/growth?workspace=${workspaceQuery}`,
      };
    }),
    partialErrors,
  };
}
