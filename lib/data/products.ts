import { getProductCategoryDiscoveryKinds } from "@/lib/product-categories";
import { normalizePublicSearchText } from "@/lib/search/normalization";
import type { SubmissionReceipt } from "@/lib/http/submission-idempotency";
import { discussionLikeInfo } from "@/lib/data/discussion-likes";
import { DISCUSSION_PAGE_SIZE, discussionContentSelect, discussionPageSelect, getEntityDiscussionPage, mapDiscussionPage } from "@/lib/data/entity-discussions";
import { encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";
import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";
import { isOwnerProductLocked } from "@/lib/products/rejection-policy";
import { Prisma, ReviewStatus } from "@prisma/client";
import { requestMemo } from "@/lib/cache/request-memo";
import { publicReadCache } from "@/lib/cache/public-discovery";
import { retainPublicDiscovery } from "@/lib/data/discovery-visibility";
import { prisma } from "@/lib/db/prisma";
import { reassignUserManagedMediaOwnerFromValue } from "@/lib/media/records";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import {
  type ProductDetail,
  type ProductKind,
  type ProductBadge,
  type SimilarProduct,
  type ProductUpdate,
} from "@/lib/ravaj-products";
import { getProductRank, computeRanking, computeProductGrowth } from "@/lib/data/ranking";
import { dbCreateNotification, dbUnreadReplyDiscussionIds } from "@/lib/data/notifications";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { queueContentEditRequest } from "@/lib/data/content-review";
import { kickNotificationDispatch, nextReviewRound, persistContentSubmittedEvents, persistContentEditSubmittedEvent } from "@/lib/notifications/business-events";
import { PublicRequestError } from "@/lib/http/public-request-error";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { ProductValidationError } from "@/lib/products/mutation-errors";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getPlanLimits } from "@/lib/revenue/plus-contract";
import { resolvePersonalUserPlusBadges } from "@/lib/public-profiles/plus-badge";
import {
  legacyPublicPublisherSummary,
  resolvePublisherIdentities,
  resolvePublisherIdentity,
  toPublicPublisherSummary,
} from "@/lib/public-profiles/publisher-identity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import { adminProductCreatorName, selectedProductPublisher } from "@/lib/public-profiles/product-attribution";
import { findAdminProvisionedPublisherAssets } from "@/lib/public-profiles/admin-avatar";
import { getPublicPersonProfileByUsername } from "@/lib/public-profiles/people";
import { isQuotaIncreaseBlocked } from "@/lib/revenue/quotas";
import {
  normalizeProductLifecycleStage,
  PRODUCT_DISCOVERY_KIND_CATEGORY_VALUES,
  PRODUCT_DISCOVERY_KIND_DB_VALUES,
  PRODUCT_LANDING_KIND_DB_VALUES,
  resolveProductDiscoveryKind,
  type ProductLandingKind,
} from "@/lib/products/presentation";
import { isSafeProductExternalUrl, normalizeProductViewingUrl, validateProductSubmission } from "@/lib/products/submission-validation";
import { INDEXABLE_DIGITAL_PRODUCT_FILTER, NON_DIGITAL_PRODUCT_KINDS, NON_DIGITAL_PRODUCT_CATEGORIES, DIGITAL_PRODUCT_KINDS, DIGITAL_PRODUCT_CATEGORIES } from "@/lib/seo/digital-products";
import { PRODUCT_PUBLICATION_TERMS_VERSION, resolveProductSubmissionKind } from "@/lib/products/submission-policy";
import {
  appendProductMutationEvent,
  findProductMutationReceipt,
  lockProductMutationRequest,
  mutationRequestId,
  receiptMetadata,
  type ProductMutationAnalyticsContext,
} from "@/lib/product-analytics/server-mutations";

export type ProductSummary = {
  name: string;
  slug: string;
  tagline: string;
  shortDescription?: string;
  description: string;
  kind: string;
  primaryKind?: ProductLandingKind | null;
  status: string;
  category: string;
  primaryCtaLabel: string;
  cover: string;
  icon: string;
  supportCount: number;
  discussionCount: number;
  followerCount: number;
  voteCount: number;
  rank: number;
  growthRank: number;
  growthScore: number;
  growthPercent: number;
  releasedAt: string;
  tags?: string[];
  badges?: string[];
  isLandingFeatured?: boolean;
  publisher: PublicPublisherSummary;
};

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

export const QUICK_REACTION_KEYS = ["interesting", "use", "want", "later", "more"] as const;

const BASE_REACTIONS = [
  { key: "interesting", label: "جالبه", count: "0", icon: "😍" },
  { key: "use", label: "استفاده می‌کنم", count: "0", icon: "👍" },
  { key: "want", label: "می‌خوامش", count: "0", icon: "🙌" },
  { key: "later", label: "بعداً بررسی می‌کنم", count: "0", icon: "⏱" },
  { key: "more", label: "اطلاعات بیشتری می‌خوام", count: "0", icon: "ℹ️" },
];

export type PublicProductMetadata = Partial<ProductDetail> & {
  iconImage?: unknown;
  iconImageUrl?: unknown;
  icon?: unknown;
  logo?: unknown;
  logoUrl?: unknown;
  appIcon?: unknown;
  avatar?: unknown;
  coverImage?: unknown;
  cover?: unknown;
  image?: unknown;
  gallery?: unknown;
  videoUrl?: unknown;
  shortDescription?: unknown;
  heroDescription?: unknown;
  summary?: unknown;
  tags?: unknown;
};

export function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function textListValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean);
  return textValue(value)
    .split(/[،,\n]/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeComparableText(value: string): string {
  return value.replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/‌/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

const GENERATED_MEDIA_TEXT = /(?:chatgpt\s*image|dall[-–— ]?e|midjourney|screenshot|screen\s*shot|whatsapp\s*image|telegram\s*image|^img[-_ ]?\d|^image[-_ ]?\d|^photo[-_ ]?\d|\.(?:png|jpe?g|webp|avif|gif|heic|svg)$)/i;

function isUnhelpfulProductMediaText(value: unknown): boolean {
  const text = textValue(value);
  if (!text) return true;
  return GENERATED_MEDIA_TEXT.test(text) || /^[a-f0-9_-]{16,}$/i.test(text);
}

function productImageAlt(value: unknown, productTitle: string, index: number, cover = false): string {
  const current = textValue(value);
  if (!isUnhelpfulProductMediaText(current)) return current;
  return cover
    ? `تصویر اصلی محصول ${productTitle}`
    : `تصویر ${index.toLocaleString("fa-IR")} از محصول ${productTitle}`;
}

function productImageTitle(value: unknown, index: number, cover = false): string {
  const current = textValue(value);
  if (!isUnhelpfulProductMediaText(current)) return current;
  return cover ? "تصویر اصلی محصول" : `تصویر ${index.toLocaleString("fa-IR")}`;
}

function tagTitleSet(value: unknown): Set<string> {
  return new Set(textListValue(value).map(normalizeComparableText).filter(Boolean));
}

function isGenericBadgeType(value: string): boolean {
  const normalized = normalizeComparableText(value);
  return !normalized || ["نشان", "badge", "badges", "رتبه", "مجوز", "افتخار"].includes(normalized);
}

function shouldHideLegacyTagBadge(args: { title: string; type: string; description: string; imageUrl: string; link: string; productTags: Set<string> }): boolean {
  if (!args.productTags.has(normalizeComparableText(args.title))) return false;
  return !args.description && !args.imageUrl && !args.link && isGenericBadgeType(args.type);
}

export function normalizeProductBadges(value: unknown, productTags: unknown = []): ProductBadge[] {
  if (!Array.isArray(value)) return [];

  const tagSet = tagTitleSet(productTags);

  return value
    .map((item): ProductBadge | null => {
      if (typeof item === "string") {
        const title = item.trim();
        if (!title || tagSet.has(normalizeComparableText(title))) return null;
        return { title };
      }

      if (!item || typeof item !== "object" || Array.isArray(item)) return null;

      const record = item as Record<string, unknown>;
      const title = textValue(record.title ?? record.name ?? record.label);
      if (!title) return null;

      const description = textValue(record.description ?? record.desc);
      const rawImageUrl = textValue(record.imageUrl ?? record.image ?? record.src ?? record.url);
      const rawLink = textValue(record.link ?? record.href);
      const imageUrl = rawImageUrl && isTrustedPersistedMediaUrl(rawImageUrl) ? rawImageUrl : "";
      const link = rawLink && isSafeProductExternalUrl(rawLink) ? rawLink : "";
      const type = textValue(record.type);

      // ریشهٔ باگ: در نسخه‌های قبلی، تگ‌های محصول داخل metadata.badges ذخیره شده‌اند
      // و گاهی بعد از یک بار ذخیره با type عمومی «نشان» برمی‌گشتند. اگر عنوانِ badge دقیقاً
      // یکی از تگ‌های همان محصول باشد و هیچ تصویر/لینک/توضیح معناداری نداشته باشد، نشان واقعی نیست.
      if (shouldHideLegacyTagBadge({ title, type, description, imageUrl, link, productTags: tagSet })) return null;

      return {
        title,
        description: description || undefined,
        imageUrl: imageUrl || undefined,
        link: link || undefined,
        type: type || undefined,
      };
    })
    .filter((item): item is ProductBadge => item !== null);
}

function normalizeRelatedProductRefs(value: unknown): string[] {
  if (!Array.isArray(value)) return textListValue(value);
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        return textValue(record.slug ?? record.name ?? record.title);
      }
      return "";
    })
    .filter(Boolean);
}

function relatedProductsToSimilarProducts(value: unknown): SimilarProduct[] {
  return normalizeRelatedProductRefs(value).map((item) => ({
    name: item,
    tagline: "محصول مرتبط در رواج",
    rating: "—",
    accent: "from-violet-500 to-fuchsia-500",
    slug: item,
  }));
}

async function resolveSimilarProducts(value: unknown, currentSlug: string): Promise<SimilarProduct[]> {
  const refs = normalizeRelatedProductRefs(value).filter((item) => item !== currentSlug);
  if (!refs.length) return [];

  const rows = await prisma.product.findMany({
    where: {
      status: { in: PUBLIC_REVIEW_STATUSES },
      OR: [
        { slug: { in: refs } },
        { title: { in: refs } },
      ],
    },
    take: 12,
    select: { slug: true, title: true, tagline: true, coverImage: true, gallery: true, metadata: true },
  });

  const rankMap = await computeRanking();
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const byTitle = new Map(rows.map((row) => [row.title, row]));
  const seen = new Set<string>();

  return refs
    .map((ref, index): SimilarProduct | null => {
      const row = bySlug.get(ref) ?? byTitle.get(ref);
      if (!row) return null;
      if (seen.has(row.slug)) return null;
      seen.add(row.slug);
      const meta = (row.metadata ?? {}) as PublicProductMetadata;
      const rank = rankMap.get(row.slug)?.rank;
      return {
        name: row.title,
        tagline: row.tagline ?? textValue(meta.tagline) ?? "محصول مرتبط در رواج",
        rating: rank ? `رتبه ${rank.toLocaleString("fa-IR")}` : "—",
        accent: ["from-violet-500 to-fuchsia-500", "from-emerald-500 to-teal-600", "from-sky-500 to-indigo-500"][index % 3],
        slug: row.slug,
        icon: resolveProductIcon(meta),
        cover: resolveProductCover(row.coverImage, row.gallery, meta),
      } satisfies SimilarProduct;
    })
    .filter((item): item is SimilarProduct => Boolean(item));
}

function normalizeProductUpdates(value: unknown): ProductUpdate[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductUpdate | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const title = textValue(record.title);
      const description = textValue(record.description ?? record.body);
      if (!title || !description) return null;
      return {
        id: textValue(record.id) || undefined,
        title,
        type: textValue(record.type) || "آپدیت",
        date: textValue(record.date) || faDateValue(new Date()),
        description,
      };
    })
    .filter((item): item is ProductUpdate => item !== null);
}

export function firstGalleryImage(value: unknown): string {
  if (!Array.isArray(value)) return "";
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as { src?: unknown; url?: unknown };
    const src = textValue(record.src) || textValue(record.url);
    if (src && isTrustedPersistedMediaUrl(src)) return src;
  }
  return "";
}

export function resolveProductCover(coverImage: unknown, gallery: unknown, meta: PublicProductMetadata): string {
  const candidates = [coverImage, meta.coverImage, meta.cover, meta.image].map(textValue);
  return candidates.find((url) => isTrustedPersistedMediaUrl(url)) || firstGalleryImage(gallery) || firstGalleryImage(meta.gallery);
}

export function resolveProductIcon(meta: PublicProductMetadata): string {
  return [meta.iconImage, meta.iconImageUrl, meta.icon, meta.logo, meta.logoUrl, meta.appIcon, meta.avatar]
    .map(textValue)
    .find((url) => isTrustedPersistedMediaUrl(url)) || "";
}

function normalizeGallery(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
    .map((item) => ({ ...item }))
    .filter((item) => textValue(item.src) || textValue(item.url));
}

function mergeGallerySources(dbGallery: unknown, metaGallery: unknown, coverImage: unknown, title: string): Record<string, unknown>[] {
  const seen = new Set<string>();
  const next: Record<string, unknown>[] = [];

  const push = (item: Record<string, unknown>, cover = false) => {
    const src = textValue(item.src) || textValue(item.url);
    if (!src || !isTrustedPersistedMediaUrl(src) || seen.has(src)) return;
    seen.add(src);
    const position = next.length + 1;
    next.push({
      ...item,
      src,
      alt: productImageAlt(item.alt, title, position, cover),
      title: productImageTitle(item.title, position, cover),
      type: textValue(item.type) || "image",
    });
  };

  const cover = textValue(coverImage);
  if (cover) push({ src: cover, type: "image" }, true);
  for (const item of normalizeGallery(dbGallery)) push(item);
  for (const item of normalizeGallery(metaGallery)) push(item);
  return next;
}

export type ProductListOptions = {
  page?: number;
  pageSize?: number;
  query?: string;
  category?: string;
  kindGroup?: "website" | "app" | "digital" | "physical" | "hardware" | "service";
  primaryKind?: ProductLandingKind;
  statusGroups?: Array<"ready" | "launched" | "sale" | "beta" | "building">;
  sort?: "newest" | "oldest" | "popular" | "support";
  ownerWorkspaceId?: string;
};

function productListSqlConditions(options: ProductListOptions) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p.status::text IN ('approved', 'published')`,
    Prisma.sql`LOWER(BTRIM(COALESCE(p.kind, ''))) NOT IN (${Prisma.join([...NON_DIGITAL_PRODUCT_KINDS])})`,
    Prisma.sql`LOWER(BTRIM(REPLACE(COALESCE(p.category, ''), '‌', ' '))) NOT IN (${Prisma.join(NON_DIGITAL_PRODUCT_CATEGORIES.map((value) => value.replace(/\u200c/g, " ").toLowerCase()))})`,
    Prisma.sql`(
      LOWER(BTRIM(COALESCE(p.kind, ''))) IN (${Prisma.join([...DIGITAL_PRODUCT_KINDS])})
      OR LOWER(BTRIM(REPLACE(COALESCE(p.category, ''), '‌', ' '))) IN
         (${Prisma.join(DIGITAL_PRODUCT_CATEGORIES.map((value) => value.replace(/\u200c/g, " ").toLowerCase()))})
    )`,
  ];
  const query = normalizePublicSearchText(options.query);
  if (query) {
    conditions.push(Prisma.sql`p.search_text_normalized LIKE ${`%${query}%`}`);
  }
  if (options.category?.trim()) {
    const category = options.category.trim();
    const directMatch = Prisma.sql`LOWER(COALESCE(p.category, '')) = LOWER(${category})`;
    const kinds = getProductCategoryDiscoveryKinds(category);
    conditions.push(kinds
      ? Prisma.sql`(${directMatch} OR LOWER(TRIM(COALESCE(p.kind, ''))) IN (${Prisma.join([...kinds])}))`
      : directMatch);
  }
  if (options.ownerWorkspaceId?.trim()) {
    conditions.push(Prisma.sql`p."ownerWorkspaceId" = ${options.ownerWorkspaceId.trim()}`);
  }
  if (options.kindGroup) {
    const kindValues = PRODUCT_DISCOVERY_KIND_DB_VALUES[options.kindGroup];
    const categoryValues = PRODUCT_DISCOVERY_KIND_CATEGORY_VALUES[options.kindGroup];
    conditions.push(Prisma.sql`(
      LOWER(COALESCE(p.kind, '')) IN (${Prisma.join(kindValues)})
      OR LOWER(COALESCE(p.category, '')) IN (${Prisma.join(categoryValues.map((value) => value.toLowerCase()))})
    )`);
  }
  if (options.primaryKind) {
    conditions.push(Prisma.sql`LOWER(BTRIM(COALESCE(p.kind, ''))) IN (${Prisma.join([...PRODUCT_LANDING_KIND_DB_VALUES[options.primaryKind]])})`);
  }
  const statusConditions: Record<NonNullable<ProductListOptions["statusGroups"]>[number], Prisma.Sql> = {
    ready: Prisma.sql`(COALESCE(p.stage, '') ILIKE '%ready%' OR COALESCE(p.stage, '') ILIKE '%استفاده%' OR COALESCE(p.stage, '') ILIKE '%فعال%' OR COALESCE(p.stage, '') ILIKE '%آماده عرضه%')`,
    launched: Prisma.sql`(LOWER(TRIM(COALESCE(p.stage, ''))) IN ('launched', 'released', 'عرضه شده', 'عرضه‌شده'))`,
    sale: Prisma.sql`(COALESCE(p.stage, '') ILIKE '%sale%' OR COALESCE(p.stage, '') ILIKE '%فروش%')`,
    beta: Prisma.sql`(COALESCE(p.stage, '') ILIKE '%beta%' OR COALESCE(p.stage, '') ILIKE '%بتا%')`,
    building: Prisma.sql`(COALESCE(p.stage, '') ILIKE '%build%' OR COALESCE(p.stage, '') ILIKE '%ساخت%')`,
  };
  if (options.statusGroups?.length) {
    conditions.push(Prisma.sql`(${Prisma.join(options.statusGroups.map((group) => statusConditions[group]), " OR ")})`);
  }
  return Prisma.join(conditions, " AND ");
}

async function orderedProductIds(options: ProductListOptions, offset: number, take: number) {
  const where = productListSqlConditions(options);
  const order = options.sort === "oldest"
    ? Prisma.sql`COALESCE(p."publishedAt", p."createdAt") ASC, p.id ASC`
    : options.sort === "newest"
      ? Prisma.sql`COALESCE(p."publishedAt", p."createdAt") DESC, p.id ASC`
      : options.sort === "support"
        ? Prisma.sql`COALESCE(i.supports, 0) DESC, COALESCE(p."publishedAt", p."createdAt") DESC, p.id ASC`
        : Prisma.sql`(
            COALESCE(i.votes, 0) * 5
            + COALESCE(i.supports, 0) * 4
            + COALESCE(d.discussions, 0) * 3
            + COALESCE(i.follows, 0) * 2
            + COALESCE(p."reactionCount", 0) * 1.5
          ) DESC, COALESCE(p."publishedAt", p."createdAt") DESC, p.id ASC`;
  return prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH interaction_counts AS (
      SELECT slug,
        COUNT(*) FILTER (WHERE type = 'support')::int AS supports,
        COUNT(*) FILTER (WHERE type = 'follow')::int AS follows,
        COUNT(*) FILTER (WHERE type = 'vote')::int AS votes
      FROM entity_interactions
      WHERE "entityType" = 'product'
      GROUP BY slug
    ), discussion_counts AS (
      SELECT "productId", COUNT(*)::int AS discussions
      FROM discussions
      WHERE "productId" IS NOT NULL AND "deletedAt" IS NULL AND "moderationStatus" = 'published'
      GROUP BY "productId"
    )
    SELECT p.id
    FROM products p
    LEFT JOIN interaction_counts i ON i.slug = p.slug
    LEFT JOIN discussion_counts d ON d."productId" = p.id
    WHERE ${where}
    ORDER BY ${order}
    OFFSET ${offset}
    LIMIT ${take}
  `);
}

function publicProductWhere(options: ProductListOptions): Prisma.ProductWhereInput {
  const query = options.query?.trim();
  const category = options.category?.trim();

  const stageFilters: Record<NonNullable<ProductListOptions["statusGroups"]>[number], Prisma.ProductWhereInput> = {
    ready: { OR: [{ stage: { contains: "ready", mode: "insensitive" } }, { stage: { contains: "استفاده" } }, { stage: { contains: "فعال" } }, { stage: { contains: "آماده عرضه" } }] },
    launched: { OR: [{ stage: { in: ["launched", "released"], mode: "insensitive" } }, { stage: { in: ["عرضه شده", "عرضه‌شده"] } }] },
    sale: { OR: [{ stage: { contains: "sale", mode: "insensitive" } }, { stage: { contains: "فروش" } }] },
    beta: { OR: [{ stage: { contains: "beta", mode: "insensitive" } }, { stage: { contains: "بتا" } }] },
    building: { OR: [{ stage: { contains: "build", mode: "insensitive" } }, { stage: { contains: "ساخت" } }, { status: { in: [ReviewStatus.draft, ReviewStatus.pending_review, ReviewStatus.needs_edit] } }] },
  };
  const and: Prisma.ProductWhereInput[] = [];
  if (query) {
    and.push({
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { slug: { contains: query, mode: "insensitive" } },
        { tagline: { contains: query, mode: "insensitive" } },
        { description: { contains: query, mode: "insensitive" } },
        { category: { contains: query, mode: "insensitive" } },
      ],
    });
  }
  if (category) {
    const directMatch = { category: { equals: category, mode: "insensitive" as const } };
    const kinds = getProductCategoryDiscoveryKinds(category);
    and.push(kinds ? {
      OR: [directMatch, { kind: { in: [...kinds], mode: "insensitive" } }],
    } : directMatch);
  }
  if (options.kindGroup) {
    and.push({
      OR: [
        { kind: { in: [...PRODUCT_DISCOVERY_KIND_DB_VALUES[options.kindGroup]], mode: "insensitive" } },
        { category: { in: [...PRODUCT_DISCOVERY_KIND_CATEGORY_VALUES[options.kindGroup]], mode: "insensitive" } },
      ],
    });
  }
  if (options.primaryKind) {
    and.push({ kind: { in: [...PRODUCT_LANDING_KIND_DB_VALUES[options.primaryKind]], mode: "insensitive" } });
  }
  if (options.statusGroups?.length) {
    and.push({ OR: options.statusGroups.map((group) => stageFilters[group]) });
  }
  return {
    status: { in: PUBLIC_REVIEW_STATUSES },
    ...(options.ownerWorkspaceId?.trim() ? { ownerWorkspaceId: options.ownerWorkspaceId.trim() } : {}),
    AND: [INDEXABLE_DIGITAL_PRODUCT_FILTER, ...and],
  };
}

const publicProductListSelect = {
  id: true,
  slug: true,
  title: true,
  tagline: true,
  description: true,
  category: true,
  creatorName: true,
  creatorId: true,
  kind: true,
  stage: true,
  status: true,
  coverImage: true,
  gallery: true,
  tags: true,
  viewCount: true,
  reactionCount: true,
  followCount: true,
  metadata: true,
  publishedAt: true,
  createdAt: true,
  _count: {
    select: {
      discussions: { where: { deletedAt: null, moderationStatus: "published" } },
    },
  },
} satisfies Prisma.ProductSelect;

async function loadPublicProductCount(options: ProductListOptions = {}) {
  if (normalizePublicSearchText(options.query)) {
    try {
      const [row] = await prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
        SELECT count(*) AS total FROM products p WHERE ${productListSqlConditions(options)}
      `);
      return Number(row?.total ?? 0);
    } catch (error) {
      console.error("[products:count] normalized search failed; using public Prisma fallback", error);
    }
  }
  return prisma.product.count({ where: publicProductWhere(options) });
}

const cachedPublicProductCount = publicReadCache("product-count", loadPublicProductCount);

export async function dbCountProducts(options: ProductListOptions = {}) {
  const normalized = {
    query: options.query?.trim() || undefined,
    category: options.category?.trim() || undefined,
    kindGroup: options.kindGroup,
    primaryKind: options.primaryKind,
    statusGroups: [...new Set(options.statusGroups ?? [])].sort(),
    ownerWorkspaceId: options.ownerWorkspaceId?.trim() || undefined,
  };

  // Free-text searches and owner-scoped counts can create unbounded or private cache keys.
  // Keep those reads uncached; public directory counts share the same invalidation tag
  // and 30-second freshness window as the public product list.
  if (normalized.query || normalized.ownerWorkspaceId) {
    return loadPublicProductCount(normalized);
  }

  return cachedPublicProductCount(normalized);
}

async function loadPublicProducts(options: ProductListOptions = {}): Promise<ProductSummary[]> {
  const page = Math.max(1, Math.floor(options.page || 1));
  const pageSize = Math.min(60, Math.max(1, Math.floor(options.pageSize || 24)));
  let orderedIds: Array<{ id: string }>;
  try {
    orderedIds = await orderedProductIds(options, (page - 1) * pageSize, pageSize);
  } catch (error) {
    console.error("[products:list] ranked query failed; using public Prisma fallback", error);
    if (options.sort === "popular") {
      const rankMap = await computeRanking();
      const candidates = await prisma.product.findMany({
        where: publicProductWhere(options),
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        select: { id: true, slug: true },
      });
      candidates.sort(
        (a, b) =>
          (rankMap.get(a.slug)?.rank ?? Number.MAX_SAFE_INTEGER) -
          (rankMap.get(b.slug)?.rank ?? Number.MAX_SAFE_INTEGER),
      );
      orderedIds = candidates.slice((page - 1) * pageSize, page * pageSize).map(({ id }) => ({ id }));
    } else {
      const orderBy: Prisma.ProductOrderByWithRelationInput[] = options.sort === "oldest"
        ? [{ publishedAt: "asc" }, { createdAt: "asc" }, { id: "asc" }]
        : options.sort === "support"
          ? [{ reactionCount: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }]
          : [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }];
      orderedIds = await prisma.product.findMany({
        where: publicProductWhere(options),
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true },
      });
    }
  }
  if (!orderedIds.length) return [];
  const position = new Map(orderedIds.map((row, index) => [row.id, index]));
  // Public discovery deliberately selects only the legacy/public scalar contract.
  // This keeps the landing readable during a rolling deploy where application code
  // may reach production before the Workspace ownership migration is applied.
  const rows = await prisma.product.findMany({
    where: { id: { in: orderedIds.map((row) => row.id) }, status: { in: PUBLIC_REVIEW_STATUSES } },
    select: publicProductListSelect,
  });
  rows.sort((a, b) => (position.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (position.get(b.id) ?? Number.MAX_SAFE_INTEGER));

  const publisherByProduct = new Map<string, PublicPublisherSummary>();
  try {
    const ownershipRows = await prisma.product.findMany({
      where: { id: { in: rows.map((row) => row.id) } },
      select: { id: true, ownerWorkspaceId: true },
    });
    const workspaceIds = ownershipRows
      .map((row) => row.ownerWorkspaceId)
      .filter((id): id is string => Boolean(id));
    const identities = await resolvePublisherIdentities(workspaceIds);
    for (const row of ownershipRows) {
      if (!row.ownerWorkspaceId) continue;
      const identity = identities.get(row.ownerWorkspaceId);
      if (identity) publisherByProduct.set(row.id, toPublicPublisherSummary(identity));
    }
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) {
      console.warn("[products:list] publisher ownership schema unavailable; using legacy public publisher names");
    } else {
      console.error("[products:list] publisher enrichment failed closed", error);
    }
  }

  const adminOwnerIds = rows
    .filter((row) => adminProductCreatorName(row.creatorName, row.metadata) && row.creatorId)
    .map((row) => row.creatorId)
    .filter((id): id is string => Boolean(id));
  const adminAssets = await findAdminProvisionedPublisherAssets(adminOwnerIds);
  const slugs = rows.map((row) => row.slug);
  const [rankResult, growthResult, interactionsResult] = await Promise.allSettled([
    computeRanking(),
    computeProductGrowth(),
    prisma.entityInteraction.groupBy({
      by: ["slug", "type"],
      where: { entityType: "product", slug: { in: slugs } },
      _count: { _all: true },
    }),
  ]);
  const rankMap = rankResult.status === "fulfilled" ? rankResult.value : new Map<string, { rank: number; total: number; score: number }>();
  const growthMap = growthResult.status === "fulfilled" ? growthResult.value : new Map();
  const interactionGroups = interactionsResult.status === "fulfilled" ? interactionsResult.value : [];
  if (rankResult.status === "rejected") console.error("[products:list] ranking enrichment failed", rankResult.reason);
  if (growthResult.status === "rejected") console.error("[products:list] growth enrichment failed", growthResult.reason);
  if (interactionsResult.status === "rejected") console.error("[products:list] interaction enrichment failed", interactionsResult.reason);
  const supportMap = new Map<string, number>();
  const voteMap = new Map<string, number>();
  const followMap = new Map<string, number>();
  for (const item of interactionGroups) {
    if (item.type === "support") supportMap.set(item.slug, item._count._all);
    if (item.type === "vote") voteMap.set(item.slug, item._count._all);
    if (item.type === "follow") followMap.set(item.slug, item._count._all);
  }
  return rows.map((p) => {
      const meta = (p.metadata ?? {}) as PublicProductMetadata & { landingFlags?: unknown; isLandingFeatured?: unknown };
      const tags = textListValue(p.tags ?? meta.tags);
      const badges = normalizeProductBadges(meta.badges, p.tags).map((badge) => typeof badge === "string" ? badge : badge.title).filter(Boolean);
      const rank = rankMap.get(p.slug)?.rank ?? 999;
      const growthInfo = growthMap.get(p.slug);
      const titleSet = new Set([...tags, ...badges].map(normalizeComparableText));
      const isLandingFeatured = Boolean(meta.isLandingFeatured) || ["ترند", "trend", "منتخب امروز", "selected today", "selected_today"].some((tag) => titleSet.has(normalizeComparableText(tag)));
      return {
        name: p.title,
        slug: p.slug,
        tagline: p.tagline ?? meta.tagline ?? "",
        shortDescription: textValue(meta.shortDescription ?? meta.heroDescription ?? meta.summary),
        description: p.description ?? meta.description ?? p.tagline ?? "",
        kind: resolveProductDiscoveryKind(p.kind ?? meta.kind, p.category ?? meta.category),
        primaryKind: (Object.entries(PRODUCT_LANDING_KIND_DB_VALUES) as Array<[ProductLandingKind, readonly string[]]>)
          .find(([, values]) => values.includes(String(p.kind ?? "").trim().toLowerCase()))?.[0] ?? null,
        status: p.stage ?? meta.status ?? "active",
        category: p.category ?? meta.category ?? "",
        primaryCtaLabel: meta.primaryCtaLabel ?? "مشاهده محصول",
        cover: resolveProductCover(p.coverImage, p.gallery, meta),
        icon: resolveProductIcon(meta),
        supportCount: supportMap.get(p.slug) ?? 0,
        discussionCount: p._count.discussions,
        followerCount: followMap.get(p.slug) ?? p.followCount,
        voteCount: voteMap.get(p.slug) ?? 0,
        rank,
        growthRank: growthInfo?.growthRank ?? 999,
        growthScore: growthInfo?.growthScore ?? 0,
        growthPercent: growthInfo?.growthPercent ?? 0,
        releasedAt: (p.publishedAt ?? p.createdAt).toISOString(),
        tags,
        badges,
        isLandingFeatured,
        publisher: (() => {
          const identity = publisherByProduct.get(p.id) ?? legacyPublicPublisherSummary({ displayName: null });
          const selected = selectedProductPublisher(p.metadata);
          if (selected) {
            return { ...identity, displayName: selected.displayName, image: selected.image ?? identity.image };
          }
          const adminName = p.creatorId && adminAssets.has(p.creatorId)
            ? adminProductCreatorName(p.creatorName, p.metadata)
            : null;
          return adminName && p.creatorId
            ? { ...identity, displayName: adminName, image: adminAssets.get(p.creatorId) ?? identity.image }
            : identity;
        })(),
      };
    });
}

const cachedPublicProducts = publicReadCache("product-list", loadPublicProducts);
export async function dbListProducts(options: ProductListOptions = {}): Promise<ProductSummary[]> {
  options = { page: Number.isFinite(options.page) ? Math.max(1, Math.trunc(options.page!)) : 1,
    pageSize: Number.isFinite(options.pageSize) ? Math.min(60, Math.max(1, Math.trunc(options.pageSize!))) : 24,
    query: options.query?.trim() || undefined, category: options.category?.trim() || undefined,
    kindGroup: options.kindGroup, primaryKind: options.primaryKind, ownerWorkspaceId: options.ownerWorkspaceId?.trim() || undefined,
    statusGroups: [...new Set(options.statusGroups ?? [])].sort(), sort: options.sort ?? "popular" };
  // Search traffic and deep pagination must not create unbounded cache keys.
  if (options.query?.trim() || (options.page ?? 1) > 10) return loadPublicProducts(options);
  const rows = await cachedPublicProducts(options);
  const visible = await retainPublicDiscovery("product", rows);
  return visible.length === rows.length ? visible : loadPublicProducts(options);
}

const publicProductMetadataSelect = {
  slug: true, title: true, tagline: true, description: true, category: true,
  kind: true, status: true, gallery: true, coverImage: true, metadata: true,
} satisfies Prisma.ProductSelect;

type ProductMetadataRow = Prisma.ProductGetPayload<{ select: typeof publicProductMetadataSelect }>;
export type ProductMetadata = Pick<ProductDetail,
  "name" | "slug" | "tagline" | "description" | "category" | "kind" | "seoNoIndex" | "icon" | "gallery"
>;

// Keep SEO and the rendered detail on the same text, media and indexing contract.
function projectProductMetadata(p: ProductMetadataRow): ProductMetadata {
  const rawMeta = (p.metadata ?? {}) as Record<string, unknown>;
  const meta = rawMeta as ProductDetail;
  return {
    name: p.title,
    slug: p.slug,
    seoNoIndex: rawMeta.seoNoIndex === true,
    tagline: p.tagline ?? meta.tagline ?? "",
    description: p.description ?? meta.description ?? "",
    category: p.category ?? meta.category ?? "",
    kind: resolveProductDiscoveryKind(p.kind ?? meta.kind, p.category ?? meta.category) as ProductKind,
    icon: resolveProductIcon(rawMeta as PublicProductMetadata),
    gallery: mergeGallerySources(p.gallery, rawMeta.gallery, p.coverImage, p.title) as ProductDetail["gallery"],
  };
}

/** Public SEO reads never load discussions, ranking, identities or viewer state. */
async function loadPublicProductMetadata(rawSlug: string): Promise<ProductMetadata | undefined> {
  const product = await prisma.product.findUnique({
    where: { slug: decodeSlug(rawSlug) }, select: publicProductMetadataSelect,
  });
  if (!product || !PUBLIC_REVIEW_STATUSES.includes(product.status)) return undefined;
  return projectProductMetadata(product);
}

const legacyPublicProductDetailSelect = {
  id: true, slug: true, title: true, tagline: true, description: true, category: true, kind: true, stage: true, status: true, riskLevel: true,
  priceType: true, priceLabel: true, priceAmount: true, priceNote: true, website: true, demoUrl: true, videoUrl: true, coverImage: true,
  gallery: true, tags: true, contact: true, viewCount: true, reactionCount: true, saveCount: true, followCount: true, creatorId: true, creatorName: true,
  metadata: true, publishedAt: true, createdAt: true, updatedAt: true,
  creator: { select: { username: true, _count: { select: { products: true } } } },
} satisfies Prisma.ProductSelect;

const publicProductDetailSelect = {
  ...legacyPublicProductDetailSelect,
  ownerWorkspaceId: true,
  ownerWorkspace: { select: { _count: { select: { products: true } } } },
} satisfies Prisma.ProductSelect;

type PublicProductDetailRow = Prisma.ProductGetPayload<{ select: typeof publicProductDetailSelect }>;

async function findPublicProductDetailRow(slug: string): Promise<PublicProductDetailRow | null> {
  try {
    return await prisma.product.findUnique({ where: { slug }, select: publicProductDetailSelect });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[products:detail] workspace schema unavailable; using legacy product projection");
    const legacy = await prisma.product.findUnique({ where: { slug }, select: legacyPublicProductDetailSelect });
    if (!legacy) return null;
    return { ...legacy, ownerWorkspaceId: null, ownerWorkspace: null };
  }
}

// شمارشِ بازدیدِ محصول هنگام بازِ صفحهٔ جزئیات. بازدیدِ خودِ سازنده شمرده نمی‌شود
// تا آمارِ داشبوردش با رفرش‌های خودش بالا نرود.
export async function dbIncrementProductView(rawSlug: string, viewerId?: string): Promise<void> {
  try {
    const slug = decodeSlug(rawSlug);
    const p = await prisma.product.findUnique({ where: { slug }, select: { creatorId: true, ownerWorkspaceId: true } });
    if (!p) return;
    if (viewerId && await userCanManageOwnedEntity({ userId: viewerId, ownerWorkspaceId: p.ownerWorkspaceId, legacyOwnerUserId: p.creatorId })) return; // بازدیدِ اعضای تیم سازنده از محصولِ خودشان شمرده نشود
    await prisma.$executeRaw(Prisma.sql`UPDATE "products" SET "viewCount"="viewCount"+1 WHERE "slug"=${slug}`);
  } catch (error) {
    console.error("Failed to increment product view:", error);
    // بی‌خطر: شمارشِ بازدید نباید رندرِ صفحه را خراب کند
  }
}

async function loadProductBySlug(rawSlug: string, userId?: string): Promise<ProductDetail | undefined> {
  const slug = decodeSlug(rawSlug); // پارامترِ مسیر ممکن است percent-encoded باشد (اسلاگ فارسی)
  const p = await findPublicProductDetailRow(slug);
  if (!p) return undefined;
  const canPreview = Boolean(userId) && await userCanManageOwnedEntity({
    userId: userId!,
    ownerWorkspaceId: p.ownerWorkspaceId,
    legacyOwnerUserId: p.creatorId,
  });
  if (!PUBLIC_REVIEW_STATUSES.includes(p.status) && !canPreview) return undefined;

  const rawMeta = (p.metadata ?? {}) as Record<string, unknown>;
  const meta = rawMeta as ProductDetail;
  const detailVideoUrl = p.videoUrl ?? textValue(rawMeta.videoUrl);
  const makerMemberRows = p.ownerWorkspaceId
    ? await prisma.workspaceMember.findMany({
        where: { workspaceId: p.ownerWorkspaceId, status: "active" },
        select: { userId: true },
      })
    : [];
  const makerUserIds = new Set([
    ...makerMemberRows.map((item) => item.userId),
    ...(p.creatorId ? [p.creatorId] : []),
  ]);

  const [discussions, reactionCounts, rankInfo, resolvedSimilarProducts, interactionCounts, publisherIdentity, legacyPublicCreator, discussionTotal] = await Promise.all([
    prisma.discussion.findMany({
      where: { productId: p.id, moderationStatus: "published", deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: DISCUSSION_PAGE_SIZE + 1, select: discussionPageSelect,
    }),
    prisma.reaction.groupBy({ by: ["reactionType"], where: { productId: p.id }, _count: { _all: true } }),
    getProductRank(p.slug),
    resolveSimilarProducts(rawMeta.relatedProducts ?? meta.similarProducts, p.slug),
    prisma.entityInteraction.groupBy({ by: ["type"], where: { entityType: "product", slug: p.slug }, _count: { _all: true } }),
    p.ownerWorkspaceId ? resolvePublisherIdentity(p.ownerWorkspaceId) : Promise.resolve(null),
    !p.ownerWorkspaceId && p.creator?.username
      ? getPublicPersonProfileByUsername(p.creator.username)
      : Promise.resolve(null),
    prisma.discussion.count({ where: { productId: p.id, moderationStatus: "published", deletedAt: null } }),
  ]);

  const interactionCount = (type: string) => interactionCounts.find((item) => item.type === type)?._count._all ?? 0;
  const supportCount = interactionCount("support");
  const followerCount = interactionCount("follow");
  const voteCount = interactionCount("vote");
  const isUserCreated = rawMeta._userCreated === true || meta.lastUpdate === "همین حالا";
  const liveDiscussions = await mapDiscussionPage(discussions.slice(0, DISCUSSION_PAGE_SIZE), makerUserIds, userId);

  // نوع واکنش‌ها ثابت است، اما شمار آن‌ها همیشه فقط از رکوردهای واقعی دیتابیس می‌آید.
  const reactions = BASE_REACTIONS.map((reaction) => {
    const count = reactionCounts.find((item) => item.reactionType === reaction.key)?._count._all ?? 0;
    return { ...reaction, count: String(count) };
  });

  const stats = {
    votes: new Intl.NumberFormat("fa-IR").format(voteCount),
    supporters: new Intl.NumberFormat("fa-IR").format(supportCount),
    followers: new Intl.NumberFormat("fa-IR").format(followerCount),
    discussions: new Intl.NumberFormat("fa-IR").format(discussionTotal),
    rank: rankInfo ? String(rankInfo.rank) : "—",
  };

  // محصولِ ساخته‌شدهٔ کاربر: «اطلاعات محصول» و تاریخ‌ها را زنده از ردیفِ دیتابیس می‌سازیم
  // (وضعیت/معرفی/آخرین آپدیت خودکار، فیلدهای ورودی از metadata) — نه از مقدارِ منجمدِ زمانِ ثبت.
  const liveInfo = isUserCreated
    ? {
        productInfo: buildCreatedProductInfo(p, rawMeta),
        introducedAt: faDateValue(p.createdAt),
        lastUpdate: faDateValue(p.updatedAt),
      }
    : {};

  // Public product responses must not copy creator names, avatars, bios or
  // profile URLs from legacy product metadata (which may contain User.name).
  // Only an explicitly published identity or intentionally selected public
  // attribution is eligible for display; unpublished profiles have no URL.
  const legacyCreator = (meta.creator ?? {}) as Partial<ProductDetail["creator"]>;
  const selectedPublisher = selectedProductPublisher(p.metadata);
  const adminAttribution = adminProductCreatorName(p.creatorName, p.metadata);
  const adminAssets = adminAttribution && p.creatorId
    ? await findAdminProvisionedPublisherAssets([p.creatorId])
    : new Map<string, string | null>();
  const adminCreatorName = p.creatorId && adminAssets.has(p.creatorId) ? adminAttribution : null;
  const adminLogo = p.creatorId ? adminAssets.get(p.creatorId) ?? null : null;
  const workspaceCreator = p.ownerWorkspace;
  const creatorProductCount = workspaceCreator?._count?.products ?? p.creator?._count?.products;
  const legacyPersonIdentity = legacyPublicCreator
    ? {
        name: legacyPublicCreator.profile.displayName,
        bio: legacyPublicCreator.profile.bio || legacyPublicCreator.profile.headline || "",
        avatarUrl: legacyPublicCreator.profile.avatarRef || "ravag",
        profileHref: `/people/${encodeURIComponent(legacyPublicCreator.username)}`,
        plusBadge: legacyPublicCreator.profile.plusBadge === true,
      }
    : null;
  const creatorProfileHref = publisherIdentity?.profileHref || legacyPersonIdentity?.profileHref || null;
  const publicCreatorName = selectedPublisher?.displayName
    ?? adminCreatorName
    ?? publisherIdentity?.displayName
    ?? legacyPersonIdentity?.name
    ?? "سازنده رواج";
  const creator: ProductDetail["creator"] = {
    name: publicCreatorName,
    bio: selectedPublisher ? "" : publisherIdentity?.bio || legacyPersonIdentity?.bio || "",
    avatarText: publicCreatorName.slice(0, 2),
    avatarUrl: selectedPublisher?.image ?? adminLogo ?? publisherIdentity?.image ?? legacyPersonIdentity?.avatarUrl ?? "ravag",
    rating: legacyCreator.rating ?? "—",
    followers: legacyCreator.followers ?? "0",
    products: typeof creatorProductCount === "number"
      ? new Intl.NumberFormat("fa-IR").format(creatorProductCount) : legacyCreator.products ?? "1",
    responseRate: legacyCreator.responseRate ?? "—",
    responseTime: legacyCreator.responseTime ?? "—",
    profileSlug: creatorProfileHref?.split("/").filter(Boolean).at(-1) || undefined,
    profileHref: creatorProfileHref ?? undefined,
    organizationType: publisherIdentity?.organizationType ?? undefined,
    plusBadge: publisherIdentity?.plusBadge === true || legacyPersonIdentity?.plusBadge === true,
  };

  return {
    ...meta,
    ...projectProductMetadata(p),
    shortDescription: textValue(rawMeta.shortDescription ?? rawMeta.heroDescription ?? rawMeta.summary),
    status: normalizeProductDetailStatus(p.stage ?? meta.status ?? p.status ?? "active"),
    officialUrl: p.website ?? meta.officialUrl ?? "",
    demoUrl: p.demoUrl ?? meta.demoUrl ?? "",
    primaryCtaLabel: "مشاهده محصول",
    primaryCtaUrl: p.demoUrl || textValue(meta.demoUrl) || textValue(meta.primaryCtaUrl) || p.website || "",
    videoUrl: detailVideoUrl,
    creator,
    discussions: liveDiscussions,
    discussionsNextCursor: discussions.length > DISCUSSION_PAGE_SIZE ? encodeDateIdCursor(discussions[DISCUSSION_PAGE_SIZE - 1]) : null,
    reactions,
    stats,
    badges: normalizeProductBadges(rawMeta.badges ?? meta.badges, p.tags),
    updates: normalizeProductUpdates(rawMeta.updates ?? meta.updates),
    similarProducts: resolvedSimilarProducts,
    ...liveInfo,
  };
}

const memoProductDetail = requestMemo(loadProductBySlug);
const memoPublicMetadata = requestMemo(loadPublicProductMetadata);

export async function dbGetProductBySlug(rawSlug: string, userId?: string) {
  return memoProductDetail(decodeSlug(rawSlug), userId);
}

export async function dbGetPublicProductMetadata(rawSlug: string) {
  return memoPublicMetadata(decodeSlug(rawSlug));
}

async function productGalleryLimitForWorkspace(workspaceId?: string | null) {
  if (!workspaceId) return getPlanLimits("free").productGalleryImages;
  const state = await getWorkspaceEntitlementState(workspaceId);
  return state.limits.productGalleryImages;
}

function countProductGalleryImages(value: unknown) {
  const urls = new Set<string>();
  for (const item of normalizeGallery(value)) {
    const type = textValue(item.type).toLowerCase();
    if (type && type !== "image") continue;
    const url = textValue(item.src) || textValue(item.url);
    if (url) urls.add(url);
  }
  return urls.size;
}

function countSubmittedProductGalleryImages(input: ProductSubmission) {
  const urls = new Set<string>();
  const cover = textValue(input.coverImageUrl);
  if (cover) urls.add(cover);
  for (const raw of input.galleryUrls ?? []) {
    const url = textValue(raw);
    if (url) urls.add(url);
  }
  return urls.size;
}

export type ProductSubmission = {
  name: string;
  slug?: string;
  kind?: string;
  category: string;
  stage: string;
  tagline: string;
  shortDescription?: string;
  description: string;
  tags: string[];
  badges?: ProductBadge[];
  relatedProducts?: string[];
  features?: string[];
  suitableFor?: string[];
  website?: string;
  demoUrl?: string;
  iconImageName?: string;
  iconImageUrl?: string;
  coverImageName?: string;
  coverImageUrl?: string;
  galleryNames?: string[];
  galleryUrls?: string[];
  videoUrl?: string;
  videoFileUrl?: string;
  documents?: { name: string; url: string }[];
  contactMethods?: string[];
  email?: string;
  telegram?: string;
  socialNetwork?: string;
  socialUrl?: string;
  phone?: string;
  purchaseUrl?: string;
  price?: string;
  priceNote?: string;
  platform?: string;
  language?: string;
  accessModel?: string;
  launchAt?: string; // تاریخِ رونماییِ زمان‌بندی‌شده (ISO)؛ اگر آینده باشد، در «رونمایی‌های بعدی» می‌آید.
  problem?: string;
  solution?: string;
  competitiveAdvantage?: string;
  businessModel?: string;
  targetMarkets?: string;
  faq?: string | { question: string; answer: string }[];
  relatedLinks?: string;
  notes?: string;
  allowVotes?: boolean;
  allowDiscussions?: boolean;
  allowSupport?: boolean;
  publishMode?: string;
  scheduledAt?: string;
  needSlug?: string;
  acceptedTerms?: boolean;
};

function normalizeProductDetailStatus(value: unknown): ProductDetail["status"] {
  return normalizeProductLifecycleStage(value);
}

// نگاشتِ وضعیتِ DB به برچسبِ فارسی برای «اطلاعات محصول».
function productStatusLabel(s: string): string {
  const map: Record<string, string> = {
    published: "منتشر شده",
    approved: "تأییدشده",
    pending_review: "در انتظار بررسی",
    needs_edit: "نیازمند اصلاح",
    paused: "متوقف",
    rejected: "ردشده",
    removed: "حذف‌شده",
    draft: "پیش‌نویس",
    building: "در حال ساخت",
  };
  return map[s] ?? s;
}

function faDateValue(d: Date): string {
  try {
    return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

// «اطلاعات محصول» را برای محصولِ ساخته‌شده، زنده از ردیفِ دیتابیس می‌سازد:
// فیلدهای ورودیِ کاربر از metadata + فیلدهای خودکار (وضعیت/معرفی/آخرین آپدیت) از ستون‌ها.
type ProductRowForInfo = {
  category: string | null; website: string | null; demoUrl?: string | null; priceLabel: string | null; priceNote?: string | null; contact?: unknown;
  status: string; createdAt: Date; updatedAt: Date;
};
function buildCreatedProductInfo(p: ProductRowForInfo, meta: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: unknown) => {
    const v = typeof value === "string" ? value.trim() : value ? String(value) : "";
    if (v) rows.push({ label, value: v });
  };
  add("دسته‌بندی", p.category ?? meta.category);
  add("پلتفرم", meta.platform);
  add("مدل دسترسی", meta.accessModel);
  add("لینک رسمی", p.website ?? meta.officialUrl);
  add("لینک مشاهده محصول", p.demoUrl ?? meta.demoUrl);
  add("قیمت", p.priceLabel ?? meta.priceLabel ?? meta.price);
  add("توضیح قیمت", p.priceNote ?? meta.priceNote);
  add("زبان", meta.language);
  const contact = (typeof p.contact === "object" && p.contact !== null && !Array.isArray(p.contact) ? p.contact : {}) as Record<string, unknown>;
  add("ایمیل", contact.email ?? meta.email);
  add("تلفن", contact.phone ?? meta.phone);
  const socialNetwork = textValue(contact.socialNetwork ?? meta.socialNetwork) || (textValue(contact.telegram ?? meta.telegram) ? "تلگرام" : "");
  const socialUrl = contact.socialUrl ?? contact.telegram ?? meta.socialUrl ?? meta.telegram;
  add(socialNetwork ? `شبکه اجتماعی (${socialNetwork})` : "شبکه اجتماعی", socialUrl);
  rows.push({ label: "وضعیت", value: productStatusLabel(p.status) });
  rows.push({ label: "معرفی در رواج", value: faDateValue(p.createdAt) });
  rows.push({ label: "آخرین آپدیت", value: faDateValue(p.updatedAt) });
  return rows;
}

function slugify(value: string): string {
  return makeSlug(value, "product");
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 1;
  while (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

export async function dbCreateProduct(input: ProductSubmission, owner: { id: string; name: string | null; avatar?: string | null; bio?: string | null; workspaceId?: string | null; workspaceName?: string | null }, options: { status?: ReviewStatus; receipt?: SubmissionReceipt } = {}) {
  input = {
    ...input,
    name: textValue(input.name) || "پیش‌نویس بدون عنوان",
    category: textValue(input.category),
    stage: textValue(input.stage) || "ایده اولیه",
    tagline: textValue(input.tagline) || "پیش‌نویس محصول",
    shortDescription: textValue(input.shortDescription) || textValue(input.tagline) || "پیش‌نویس محصول",
    description: textValue(input.description) || textValue(input.tagline) || "پیش‌نویس محصول",
    tags: Array.isArray(input.tags) ? input.tags : [],
    demoUrl: normalizeProductViewingUrl(input.demoUrl),
  };
  const galleryLimit = await productGalleryLimitForWorkspace(owner.workspaceId);
  const galleryImageCount = countSubmittedProductGalleryImages(input);
  if (isQuotaIncreaseBlocked({ current: 0, next: galleryImageCount, limit: galleryLimit })) {
    throw new ProductValidationError(
      `گالری محصول در پلن فعلی حداکثر ${galleryLimit.toLocaleString("fa-IR")} تصویر دارد.`,
    );
  }

  const submittedMediaUrls = [
    input.iconImageUrl,
    input.coverImageUrl,
    input.videoFileUrl,
    input.videoUrl,
    ...(input.galleryUrls ?? []),
  ].map(textValue).filter(Boolean);
  const unsafeMediaUrl = submittedMediaUrls.find((url) => !isTrustedPersistedMediaUrl(url));
  if (unsafeMediaUrl) throw new ProductValidationError("یکی از آدرس‌های رسانه برای محیط عمومی معتبر نیست. فایل را دوباره با آپلودر رواج بارگذاری کن.");
  const validationIssues = validateProductSubmission(input as unknown as Record<string, unknown>, {
    requirePublicationFields: input.publishMode !== "draft",
  });
  if (validationIssues.length) throw new ProductValidationError(validationIssues[0].message);
  const submittedLinks = [input.website, input.demoUrl, input.purchaseUrl].map(textValue).filter(Boolean);
  if (submittedLinks.some((url) => !isSafeProductExternalUrl(url))) {
    throw new ProductValidationError("لینک‌های محصول باید آدرس عمومی و امن HTTPS بدون اطلاعات ورود باشند.");
  }
  const needSlug = textValue(input.needSlug);
  if (needSlug) {
    const need = await prisma.need.findUnique({ where: { slug: needSlug }, select: { status: true, metadata: true } });
    const needMeta = (need?.metadata ?? {}) as Record<string, unknown>;
    if (!need || !PUBLIC_REVIEW_STATUSES.includes(need.status) || needMeta.allowPublic === false) {
      throw new ProductValidationError("نیاز مبدا معتبر یا منتشرشده نیست.");
    }
  }
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : input.name));
  const kind = (resolveProductSubmissionKind(input.kind, input.category) ?? "unknown") as ProductKind;
  const creatorName = owner.workspaceName?.trim() || owner.name || "سازنده رواج";

  // Build a ProductDetail so the public detail page can render the submission.
  const detail: ProductDetail = {
    name: input.name,
    slug,
    tagline: input.tagline,
    shortDescription: textValue(input.shortDescription),
    description: input.description,
    kind,
    status: "building",
    category: input.category,
    subCategory: input.category,
    officialUrl: input.website || "",
    demoUrl: input.demoUrl || "",
    primaryCtaLabel: "مشاهده محصول",
    primaryCtaUrl: input.demoUrl || input.website || "",
    secondaryCtaLabel: "ذخیره در رواج",
    introducedAt: "همین حالا",
    lastUpdate: "همین حالا",
    creator: {
      name: creatorName,
      bio: textValue(owner.bio),
      avatarText: creatorName.slice(0, 2),
      avatarUrl: owner.avatar || "ravag",
      rating: "—",
      followers: "0",
      products: "1",
      responseRate: "—",
      responseTime: "—",
    },
    icon: input.iconImageUrl || "",
    gallery: [
      ...(input.coverImageUrl ? [{
        src: input.coverImageUrl,
        alt: productImageAlt(input.coverImageName, input.name, 1, true),
        title: productImageTitle(input.coverImageName, 1, true),
      }] : []),
      ...(input.galleryUrls ?? []).map((u, i) => ({
        src: u,
        alt: productImageAlt(input.galleryNames?.[i], input.name, i + 1),
        title: productImageTitle(input.galleryNames?.[i], i + 1),
      })),
    ],
    stats: { supporters: "0", followers: "0", discussions: "0", rank: "—" },
    badges: normalizeProductBadges(input.badges, input.tags),
    features: input.features?.filter(Boolean) ?? [],
    suitableFor: input.suitableFor?.filter(Boolean) ?? [],
    productInfo: [
      { label: "دسته‌بندی", value: input.category },
      { label: "مرحله", value: input.stage },
      ...(input.accessModel ? [{ label: "مدل دسترسی", value: input.accessModel }] : []),
      ...(input.website ? [{ label: "لینک رسمی", value: input.website }] : []),
      ...(input.businessModel ? [{ label: "مدل کسب‌وکار", value: input.businessModel }] : []),
      ...(input.targetMarkets ? [{ label: "بازار هدف", value: input.targetMarkets }] : []),
      ...(input.demoUrl ? [{ label: "لینک مشاهده محصول", value: input.demoUrl }] : []),
      ...(input.price ? [{ label: "قیمت", value: input.price }] : []),
    ],
    reactions: [],
    updates: [],
    discussions: [],
    similarProducts: input.relatedProducts?.length ? relatedProductsToSimilarProducts(input.relatedProducts) : [],
  };

  const created = await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
    data: {
      ...options.receipt,
      slug,
      title: input.name,
      tagline: input.tagline,
      description: input.description,
      category: input.category,
      kind,
      stage: input.stage,
      status: options.status ?? ReviewStatus.pending_review,
      publishedAt: options.status && PUBLIC_REVIEW_STATUSES.includes(options.status) ? new Date() : null,
      priceLabel: textValue(input.price) || null,
      priceNote: textValue(input.priceNote) || null,
      website: input.website || null,
      demoUrl: input.demoUrl || null,
      videoUrl: input.videoFileUrl || input.videoUrl || null,
      coverImage: input.coverImageUrl || null,
      gallery: detail.gallery as Prisma.InputJsonValue,
      tags: input.tags ?? [],
      contact: {
        methods: input.contactMethods ?? [],
        email: input.email ?? null,
        telegram: input.telegram ?? input.socialUrl ?? null,
        socialNetwork: input.socialNetwork ?? null,
        socialUrl: input.socialUrl ?? input.telegram ?? null,
        phone: input.phone ?? null,
        purchaseUrl: textValue(input.purchaseUrl) || null,
      },
      creatorId: owner.id,
      ownerWorkspaceId: owner.workspaceId ?? null,
      createdByUserId: owner.id,
      creatorName,
      metadata: {
        ...detail,
        documents: input.documents ?? [],
        badges: normalizeProductBadges(input.badges, input.tags),
        relatedProducts: input.relatedProducts ?? [],
        similarProducts: input.relatedProducts?.length ? relatedProductsToSimilarProducts(input.relatedProducts) : [],
        iconImage: input.iconImageUrl || "",
        icon: input.iconImageUrl || "",
        iconImageName: input.iconImageName || "",
        videoUrl: input.videoFileUrl || input.videoUrl || "",
        platform: input.platform || "",
        language: input.language || "",
        accessModel: input.accessModel || "",
        launchAt: input.launchAt || "",
        email: input.email || "",
        telegram: input.telegram || input.socialUrl || "",
        socialNetwork: input.socialNetwork || "",
        socialUrl: input.socialUrl || input.telegram || "",
        phone: input.phone || "",
        purchaseUrl: input.purchaseUrl || "",
        priceLabel: input.price || "",
        price: input.price || "",
        priceNote: input.priceNote || "",
        problem: input.problem || "",
        solution: input.solution || "",
        competitiveAdvantage: input.competitiveAdvantage || "",
        businessModel: input.businessModel || "",
        targetMarkets: input.targetMarkets || "",
        faq: input.faq || "",
        relatedLinks: input.relatedLinks || "",
        notes: input.notes || "",
        engagement: {
          allowVotes: input.allowVotes ?? true,
          allowDiscussions: input.allowDiscussions ?? true,
          allowSupport: input.allowSupport ?? false,
        },
        publishMode: input.publishMode || "review",
        ...(options.status === ReviewStatus.draft ? {
          firstSavedAsDraftAt: new Date().toISOString(),
          draftPublicationBlockers: validateProductSubmission(
            { ...input, publishMode: "review" },
            { requirePublicationFields: true },
          ).map(({ field }) => field),
        } : {}),
        scheduledAt: input.scheduledAt || "",
        needSlug: needSlug || "",
        publicationConsent: input.acceptedTerms === true
          ? { version: PRODUCT_PUBLICATION_TERMS_VERSION, acceptedAt: new Date().toISOString() }
          : null,
        _userCreated: true, // تا «اطلاعات محصول» در صفحهٔ جزئیات زنده ساخته شود
      } as Prisma.InputJsonValue,
    },
    });
    if (options.receipt) {
      await tx.productDraftMutationReceipt.create({ data: { ...options.receipt, productId: product.id } });
    }
    if ((options.status ?? ReviewStatus.pending_review) === ReviewStatus.pending_review) {
      await persistContentSubmittedEvents(tx, {
        kind: "product",
        entityId: product.id,
        entitySlug: product.slug,
        title: product.title,
        ownerUserId: owner.id,
        submittedByUserId: owner.id,
        reviewRound: 1,
        targetHref: `/me/products/${encodeURIComponent(product.slug)}`,
        adminTargetHref: `/admin/products/${encodeURIComponent(product.id)}`,
      });
    }
    if (PUBLIC_REVIEW_STATUSES.includes(product.status)) await enqueueMakerPublication(tx, "product", product.id);
    return product;
  });
  await kickNotificationDispatch();
  return created;
}

// ─── ویرایش/حذف محصولِ خود کاربر (از داشبورد) ───────────────────────
export async function dbUpdateProduct(
  slug: string,
  userId: string,
  fields: { name?: string; tagline?: string; shortDescription?: string; description?: string; kind?: string; category?: string; stage?: string; tags?: unknown; iconUrl?: string; iconImageUrl?: string; iconImageName?: string; coverUrl?: string; coverImageUrl?: string; coverImageName?: string; videoUrl?: string; videoFileUrl?: string; gallery?: unknown; galleryUrls?: unknown; galleryNames?: unknown; documents?: unknown; features?: unknown; suitableFor?: unknown; problem?: string; solution?: string; competitiveAdvantage?: string; businessModel?: string; targetMarkets?: string; faq?: unknown; relatedLinks?: string; notes?: string; allowVotes?: boolean; allowDiscussions?: boolean; allowSupport?: boolean; publishMode?: string; scheduledAt?: string; price?: string; priceLabel?: string; priceNote?: string; badges?: unknown; relatedProducts?: unknown; updates?: unknown; website?: string; demoUrl?: string; email?: string; telegram?: string; socialNetwork?: string; socialUrl?: string; phone?: string; purchaseUrl?: string; contactMethods?: unknown; platform?: string; language?: string; accessModel?: string; launchAt?: string; needSlug?: string; acceptedTerms?: boolean },
  options?: { bypassReview?: boolean; expectedUpdatedAt?: string; editReceipt?: SubmissionReceipt; draftMutation?: { workspaceId: string; allowLegacy: boolean; receipt?: SubmissionReceipt } },
) {
  const p = await prisma.product.findUnique({ where: { slug }, select: { id: true, creatorId: true, ownerWorkspaceId: true, status: true, updatedAt: true, metadata: true, coverImage: true, gallery: true, title: true, tags: true, contact: true, website: true, demoUrl: true } });
  if (!p) return { ok: false as const, status: 404, error: "Product not found" };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: p.ownerWorkspaceId, legacyOwnerUserId: p.creatorId }))) return { ok: false as const, status: 403, error: "Not your product" };
  if (isOwnerProductLocked(p.status)) return { ok: false as const, status: 409, error: "این محصول رد شده است و برای مالک فقط امکان حذف آن وجود دارد." };

  const privatelyEditable = p.status === ReviewStatus.draft || p.status === ReviewStatus.needs_edit;
  if (options?.expectedUpdatedAt && (!privatelyEditable || new Date(options.expectedUpdatedAt).getTime() !== p.updatedAt.getTime())) {
    return { ok: false as const, status: 409, error: "نسخهٔ محصول تغییر کرده است. نسخهٔ فعلی را دوباره باز کن." };
  }
  if (fields.publishMode === "draft" && !privatelyEditable && !options?.bypassReview) {
    return { ok: false as const, status: 409, error: "وضعیت محصول تغییر کرده است. صفحه را دوباره باز کن." };
  }

  if (options?.draftMutation) {
    const { workspaceId, allowLegacy } = options.draftMutation;
    if (p.ownerWorkspaceId !== workspaceId && !(allowLegacy && !p.ownerWorkspaceId && p.creatorId === userId)) {
      return { ok: false as const, status: 403, error: "پیش‌نویس به هویت دیگری تعلق دارد." };
    }
    if (p.status !== ReviewStatus.draft) {
      return { ok: false as const, status: 409, error: "وضعیت پیش‌نویس تغییر کرده است. از «محصولات من» ادامه بده." };
    }
  }

  if (typeof fields.demoUrl === "string") {
    fields = { ...fields, demoUrl: normalizeProductViewingUrl(fields.demoUrl) };
  }
  const validationIssues = validateProductSubmission(fields as Record<string, unknown>, {
    requirePublicationFields: fields.publishMode === "review" || fields.publishMode === "scheduled",
  });
  if (validationIssues.length) return { ok: false as const, status: 400, error: validationIssues[0].message };

  const beforeMeta = structuredClone((p.metadata ?? {}) as Record<string, unknown>);
  const meta = structuredClone(beforeMeta);
  // A new owner edit or resubmission invalidates a previous editorial launch
  // approval. The next public preview requires a fresh admin decision.
  if (p.status === ReviewStatus.pending_review && meta.launchDecision === "scheduled") {
    meta.launchDecision = "";
    meta.scheduledApprovalAt = "";
    delete meta.launchApprovedAt;
    delete meta.launchApprovedByAdminId;
    delete meta.requestedLaunchAt;
  }
  const galleryLimit = await productGalleryLimitForWorkspace(p.ownerWorkspaceId);
  const currentGalleryCount = countProductGalleryImages(
    mergeGallerySources(p.gallery, beforeMeta.gallery, p.coverImage, p.title),
  );
  const data: Prisma.ProductUpdateInput = {};
  if (typeof fields.name === "string" && fields.name.trim()) { data.title = fields.name.trim(); meta.name = data.title; }
  if (typeof fields.tagline === "string") { data.tagline = fields.tagline.trim() || null; meta.tagline = data.tagline || ""; }
  if (typeof fields.shortDescription === "string") { meta.shortDescription = fields.shortDescription.trim(); meta.heroDescription = meta.shortDescription; }
  if (typeof fields.description === "string") { data.description = fields.description.trim() || null; meta.description = data.description || ""; }
  if (typeof fields.kind === "string") {
    const kind = resolveProductSubmissionKind(fields.kind, fields.category ?? meta.category);
    if (kind) { data.kind = kind; meta.kind = kind; }
  }
  if (typeof fields.category === "string") { const c = fields.category.trim(); data.category = c || null; meta.category = c; }
  if (typeof fields.stage === "string") { const stage = fields.stage.trim(); data.stage = stage || null; meta.stage = stage; }
  if (Array.isArray(fields.tags)) { data.tags = fields.tags.filter((item) => typeof item === "string" && item.trim()).map((item) => String(item).trim()) as Prisma.InputJsonValue; meta.tags = data.tags; }
  if (typeof fields.publishMode === "string") {
    if (fields.publishMode !== "draft" || p.status !== ReviewStatus.needs_edit) meta.publishMode = fields.publishMode;
    if (fields.publishMode === "draft") {
      data.status = p.status === ReviewStatus.needs_edit ? ReviewStatus.needs_edit : ReviewStatus.draft;
      // Record only validator field codes from full wizard saves, not field contents.
      if (p.status === ReviewStatus.draft && typeof fields.acceptedTerms === "boolean" && typeof fields.name === "string") {
        meta.draftPublicationBlockers = validateProductSubmission(
          { ...fields, publishMode: "review" },
          { requirePublicationFields: true },
        ).map(({ field }) => field);
      }
    }
    if (fields.publishMode === "review" || fields.publishMode === "scheduled") {
      data.status = ReviewStatus.pending_review;
      if (p.status === ReviewStatus.draft) {
        meta.submittedFromDraftAt = new Date().toISOString();
        delete meta.draftPublicationBlockers;
      }
      if (fields.acceptedTerms === true) {
        meta.publicationConsent = { version: PRODUCT_PUBLICATION_TERMS_VERSION, acceptedAt: new Date().toISOString() };
      }
    }
  }
  // A needs-edit product stays needs-edit until the client explicitly submits
  // review/scheduled intent with the current publication consent.
  // اطلاعاتِ محصول (قابلِ ویرایش): لینک رسمی + پلتفرم + زبان + مدلِ دسترسی → در metadata.
  if (typeof fields.website === "string") {
    const w = fields.website.trim();
    if (w && !isSafeProductExternalUrl(w)) return { ok: false as const, status: 400, error: "لینک رسمی باید آدرس عمومی و امن HTTPS باشد." };
    data.website = w || null;
    meta.officialUrl = w;
  }
  if (typeof fields.demoUrl === "string") {
    const d = fields.demoUrl.trim();
    if (d && !isSafeProductExternalUrl(d)) return { ok: false as const, status: 400, error: "لینک مشاهده محصول باید آدرس عمومی و امن HTTPS باشد." };
    data.demoUrl = d || null;
    meta.demoUrl = d;
  }
  if (typeof fields.price === "string" || typeof fields.priceLabel === "string") {
    const label = textValue(fields.priceLabel ?? fields.price).slice(0, 120);
    data.priceLabel = label || null;
    meta.priceLabel = label;
    meta.price = label;
  }
  if (typeof fields.priceNote === "string") {
    const note = fields.priceNote.trim().slice(0, 500);
    data.priceNote = note || null;
    meta.priceNote = note;
  }
  if (fields.email !== undefined || fields.telegram !== undefined || fields.socialNetwork !== undefined || fields.socialUrl !== undefined || fields.phone !== undefined || fields.purchaseUrl !== undefined || fields.contactMethods !== undefined) {
    const currentContact = (typeof p.contact === "object" && p.contact !== null && !Array.isArray(p.contact) ? p.contact : {}) as Record<string, unknown>;
    const nextContact = {
      ...currentContact,
      methods: Array.isArray(fields.contactMethods) ? fields.contactMethods.filter((item) => typeof item === "string" && item.trim()).map((item) => String(item).trim()) : currentContact.methods,
      email: typeof fields.email === "string" ? fields.email.trim() || null : currentContact.email ?? null,
      telegram: typeof fields.telegram === "string" ? fields.telegram.trim() || null : currentContact.telegram ?? null,
      socialNetwork: typeof fields.socialNetwork === "string" ? fields.socialNetwork.trim() || null : currentContact.socialNetwork ?? null,
      socialUrl: typeof fields.socialUrl === "string" ? fields.socialUrl.trim() || null : currentContact.socialUrl ?? null,
      phone: typeof fields.phone === "string" ? fields.phone.trim() || null : currentContact.phone ?? null,
      purchaseUrl: typeof fields.purchaseUrl === "string" ? fields.purchaseUrl.trim() || null : currentContact.purchaseUrl ?? null,
    };
    if (typeof nextContact.purchaseUrl === "string" && nextContact.purchaseUrl && !isSafeProductExternalUrl(nextContact.purchaseUrl)) {
      return { ok: false as const, status: 400, error: "لینک خرید باید آدرس عمومی و امن HTTPS باشد." };
    }
    data.contact = nextContact as Prisma.InputJsonValue;
    meta.email = nextContact.email ?? "";
    meta.telegram = nextContact.telegram ?? "";
    meta.socialNetwork = nextContact.socialNetwork ?? "";
    meta.socialUrl = nextContact.socialUrl ?? "";
    meta.phone = nextContact.phone ?? "";
    meta.purchaseUrl = nextContact.purchaseUrl ?? "";
    meta.primaryCtaLabel = "مشاهده محصول";
    meta.primaryCtaUrl = textValue(data.demoUrl ?? p.demoUrl ?? meta.demoUrl) || textValue(data.website ?? meta.officialUrl) || "";
  }
  if (typeof fields.platform === "string") meta.platform = fields.platform.trim();
  if (typeof fields.language === "string") meta.language = fields.language.trim();
  if (typeof fields.accessModel === "string") meta.accessModel = fields.accessModel.trim();
  if (typeof fields.launchAt === "string") meta.launchAt = fields.launchAt.trim();
  if (typeof fields.scheduledAt === "string") meta.scheduledAt = fields.scheduledAt.trim();
  if (typeof fields.needSlug === "string") {
    const needSlug = fields.needSlug.trim();
    if (needSlug) {
      const need = await prisma.need.findUnique({ where: { slug: needSlug }, select: { status: true, metadata: true } });
      const needMeta = (need?.metadata ?? {}) as Record<string, unknown>;
      if (!need || !PUBLIC_REVIEW_STATUSES.includes(need.status) || needMeta.allowPublic === false) {
        return { ok: false as const, status: 400, error: "نیاز مبدا معتبر یا منتشرشده نیست." };
      }
    }
    meta.needSlug = needSlug;
  }
  if (Array.isArray(fields.features)) meta.features = fields.features.filter((item) => typeof item === "string" && item.trim()).map((item) => String(item).trim());
  if (Array.isArray(fields.suitableFor)) meta.suitableFor = fields.suitableFor.filter((item) => typeof item === "string" && item.trim()).map((item) => String(item).trim());
  if (typeof fields.problem === "string") meta.problem = fields.problem.trim();
  if (typeof fields.solution === "string") meta.solution = fields.solution.trim();
  if (typeof fields.competitiveAdvantage === "string") meta.competitiveAdvantage = fields.competitiveAdvantage.trim();
  if (typeof fields.businessModel === "string") meta.businessModel = fields.businessModel.trim();
  if (typeof fields.targetMarkets === "string") meta.targetMarkets = fields.targetMarkets.trim();
  if (fields.faq !== undefined) {
    if (Array.isArray(fields.faq)) {
      meta.faq = fields.faq
        .map((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) return null;
          const record = item as Record<string, unknown>;
          const question = textValue(record.question ?? record.q ?? record.title);
          const answer = textValue(record.answer ?? record.a ?? record.description ?? record.body);
          return question && answer ? { question, answer } : null;
        })
        .filter((item): item is { question: string; answer: string } => item !== null)
        .slice(0, 8);
    } else if (typeof fields.faq === "string") {
      meta.faq = fields.faq.trim();
    }
  }
  if (typeof fields.relatedLinks === "string") meta.relatedLinks = fields.relatedLinks.trim();
  if (typeof fields.notes === "string") meta.notes = fields.notes.trim();
  if (Array.isArray(fields.documents)) meta.documents = fields.documents;
  if (typeof fields.allowVotes === "boolean" || typeof fields.allowDiscussions === "boolean" || typeof fields.allowSupport === "boolean") {
    meta.engagement = {
      ...((meta.engagement && typeof meta.engagement === "object") ? meta.engagement as Record<string, unknown> : {}),
      ...(typeof fields.allowVotes === "boolean" ? { allowVotes: fields.allowVotes } : {}),
      ...(typeof fields.allowDiscussions === "boolean" ? { allowDiscussions: fields.allowDiscussions } : {}),
      ...(typeof fields.allowSupport === "boolean" ? { allowSupport: fields.allowSupport } : {}),
    };
  }
  // آیکون محصول مستقل از کاور است و برای کارت‌های لندینگ و هدر جزئیات استفاده می‌شود.
  // ارسال رشتهٔ خالی یعنی حذف/خالی کردن آیکون.
  const incomingIconUrl = typeof fields.iconImageUrl === "string" ? fields.iconImageUrl : fields.iconUrl;
  if (typeof incomingIconUrl === "string") {
    const iconUrl = incomingIconUrl.trim();
    if (iconUrl && !isTrustedPersistedMediaUrl(iconUrl)) return { ok: false as const, status: 400, error: "آدرس آیکون پایدار نیست؛ فایل را با آپلودر رواج بارگذاری کن." };
    if (iconUrl) {
      meta.iconImage = iconUrl;
      meta.icon = iconUrl;
    } else {
      delete meta.iconImage;
      delete meta.icon;
      delete meta.logo;
      delete meta.iconImageName;
    }
  }
  if (typeof fields.iconImageName === "string") meta.iconImageName = fields.iconImageName.trim();

  // مدیریتِ مدیا: تصویرِ اصلی → coverImage + gallery؛ ارسال رشتهٔ خالی یعنی حذف/خالی کردن.
  const incomingCoverUrl = typeof fields.coverImageUrl === "string" ? fields.coverImageUrl : fields.coverUrl;
  if (typeof incomingCoverUrl === "string") {
    const coverUrl = incomingCoverUrl.trim();
    const title = (data.title as string) || textValue(meta.name) || p.title || "محصول";

    if (coverUrl) {
      if (!isTrustedPersistedMediaUrl(coverUrl)) return { ok: false as const, status: 400, error: "آدرس کاور پایدار نیست؛ فایل را دوباره با آپلودر رواج بارگذاری کن." };
      data.coverImage = coverUrl;
      meta.coverImage = coverUrl;
      meta.cover = coverUrl;
      meta.image = coverUrl;
      const gallery = mergeGallerySources(p.gallery, meta.gallery, coverUrl, title);
      meta.gallery = gallery;
      data.gallery = gallery as Prisma.InputJsonValue;
    } else {
      const oldCover = resolveProductCover(p.coverImage, p.gallery, meta as PublicProductMetadata);
      data.coverImage = null;
      delete meta.coverImage;
      delete meta.cover;
      delete meta.image;
      const gallery = mergeGallerySources(p.gallery, meta.gallery, "", title).filter((item) => (textValue(item.src) || textValue(item.url)) !== oldCover);
      meta.gallery = gallery;
      data.gallery = gallery as Prisma.InputJsonValue;
    }
  }
  const incomingVideoUrl = typeof fields.videoFileUrl === "string" && fields.videoFileUrl.trim() ? fields.videoFileUrl : fields.videoUrl;
  if (typeof incomingVideoUrl === "string") {
    const videoUrl = incomingVideoUrl.trim();
    if (videoUrl && !isTrustedPersistedMediaUrl(videoUrl)) return { ok: false as const, status: 400, error: "آدرس ویدیو پایدار نیست؛ فایل را با آپلودر رواج بارگذاری کن." };
    data.videoUrl = videoUrl || null;
    meta.videoUrl = videoUrl;
  }

  if (Array.isArray(fields.galleryUrls)) {
    const title = (data.title as string) || textValue(meta.name) || p.title || "محصول";
    const names = Array.isArray(fields.galleryNames) ? fields.galleryNames : [];
    const galleryUrls = fields.galleryUrls.map((url) => typeof url === "string" ? url.trim() : String(url ?? "").trim()).filter(Boolean);
    if (galleryUrls.some((url) => !isTrustedPersistedMediaUrl(url))) return { ok: false as const, status: 400, error: "یکی از تصاویر گالری نشانی پایدار ندارد؛ آن را دوباره آپلود کن." };
    const nextGallery = galleryUrls.map((url, index) => ({
      src: url,
      alt: productImageAlt(names[index], title, index + 1),
      title: productImageTitle(names[index], index + 1),
      type: "image",
    })).filter((item) => item.src.trim());
    meta.gallery = nextGallery;
    data.gallery = nextGallery as Prisma.InputJsonValue;
  }

  if (Array.isArray(fields.gallery)) {
    const title = (data.title as string) || textValue(meta.name) || p.title || "محصول";
    const normalized = normalizeGallery(fields.gallery);
    if (normalized.some((item) => !isTrustedPersistedMediaUrl(textValue(item.src) || textValue(item.url)))) return { ok: false as const, status: 400, error: "یکی از تصاویر گالری نشانی پایدار ندارد." };
    const nextGallery = normalized.map((item, index) => ({
      ...item,
      alt: productImageAlt(item.alt, title, index + 1),
      title: productImageTitle(item.title, index + 1),
      type: textValue(item.type) || "image",
    }));
    meta.gallery = nextGallery;
    data.gallery = nextGallery as Prisma.InputJsonValue;
  }

  const nextGalleryCount = countProductGalleryImages(meta.gallery);
  if (isQuotaIncreaseBlocked({
    current: currentGalleryCount,
    next: nextGalleryCount,
    limit: galleryLimit,
  })) {
    return {
      ok: false as const,
      status: 409,
      error: `گالری محصول در پلن فعلی حداکثر ${galleryLimit.toLocaleString("fa-IR")} تصویر دارد. تصاویر موجود حذف نمی‌شوند؛ ابتدا تعداد تصاویر را کاهش بده یا پلن را ارتقا بده.`,
    };
  }

  if (fields.badges !== undefined) {
    meta.badges = normalizeProductBadges(fields.badges, p.tags);
  }

  if (fields.relatedProducts !== undefined) {
    const relatedProducts = normalizeRelatedProductRefs(fields.relatedProducts);
    meta.relatedProducts = relatedProducts;
    meta.similarProducts = relatedProducts.length ? relatedProductsToSimilarProducts(relatedProducts) : [];
  }

  if (fields.updates !== undefined) {
    meta.updates = normalizeProductUpdates(fields.updates);
  }

  const needsAdminReview = PUBLIC_REVIEW_STATUSES.includes(p.status) && !options?.bypassReview;
  if (needsAdminReview) {
    const safeFields = JSON.parse(JSON.stringify(fields)) as Record<string, unknown>;
    const changedFields = Object.keys(safeFields).filter((key) => safeFields[key] !== undefined);
    const requestId = `PER-${Date.now().toString(36).toUpperCase()}`;
    const highRiskFields = new Set(["website", "demoUrl", "purchaseUrl", "price", "priceLabel", "coverUrl", "coverImageUrl", "videoUrl", "gallery", "galleryUrls"]);
    const riskLevel = changedFields.some((field) => highRiskFields.has(field)) ? "high" : "medium";
    const requestData = {
      id: requestId,
      title: `ویرایش «${p.title}»`,
      status: "submitted",
      productId: p.id,
      productSlug: slug,
      ownerUserId: userId,
      changedFields,
      proposedFields: safeFields,
      currentSnapshot: { title: p.title, metadata: beforeMeta },
      diff: changedFields.map((field) => ({ field, before: beforeMeta[field] ?? null, after: safeFields[field] ?? null, risk: highRiskFields.has(field) ? "high" : "medium" })),
      publicImpact: "پس از تایید ادمین روی صفحه عمومی محصول اعمال می‌شود.",
      riskLevel,
      priority: riskLevel === "high" ? "important" : "normal",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const outcome = await prisma.$transaction(async (tx) => {
      // Preserve legacy PER request ids and pending-record matching.
      const pendingRows = await tx.adminRecord.findMany({
        where: { entity: "productEditRequests", status: { in: ["submitted", "in_review"] } },
        orderBy: { updatedAt: "desc" },
        take: 100,
      });
      const pending = pendingRows.find((row) => {
        const value = (row.data ?? {}) as Record<string, unknown>;
        return value.productSlug === slug && value.ownerUserId === userId;
      });
      const pendingData = (pending?.data ?? {}) as Record<string, unknown>;
      if (pending && JSON.stringify(pendingData.proposedFields ?? {}) === JSON.stringify(safeFields)) {
        // Same pending submission: don't email the admins again.
        return { id: pending.recordId, notify: false };
      }
      const finalId = pending?.recordId ?? requestId;
      if (pending) {
        await tx.adminRecord.update({
          where: { id: pending.id },
          data: { data: { ...requestData, id: finalId, createdAt: pendingData.createdAt ?? requestData.createdAt } as Prisma.InputJsonValue, status: "submitted" },
        });
      } else {
        await tx.adminRecord.create({
          data: { entity: "productEditRequests", recordId: requestId, status: "submitted", data: requestData as Prisma.InputJsonValue },
        });
      }
      // Queueing the event and saving the review request must succeed together.
      await persistContentEditSubmittedEvent(tx, {
        kind: "product",
        entityId: p.id,
        entitySlug: slug,
        title: p.title,
        ownerUserId: userId,
        actorUserId: userId,
        requestId: finalId,
        changedFields,
      });
      return { id: finalId, notify: true };
    });
    if (outcome.notify) await kickNotificationDispatch();
    return { ok: true as const, pendingReview: true as const, requestId: outcome.id };
  }

  const productData = { ...data, metadata: meta as Prisma.InputJsonValue };
  const draftReceipt = options?.editReceipt ?? options?.draftMutation?.receipt;
  const submittingForReview = privatelyEditable && data.status === ReviewStatus.pending_review;
  let updatedAt: string | undefined;
  if (privatelyEditable) {
    const version = new Date(Math.max(Date.now(), p.updatedAt.getTime() + 1));
    await prisma.$transaction(async (tx) => {
      if (draftReceipt) await tx.productDraftMutationReceipt.create({
        data: { ...draftReceipt, productId: p.id, createdAt: version },
      });
      const updated = await tx.product.updateMany({
        where: { id: p.id, status: p.status, updatedAt: p.updatedAt, ownerWorkspaceId: p.ownerWorkspaceId },
        data: { ...productData, updatedAt: version },
      });
      if (!updated.count) throw new PublicRequestError("محصول هم‌زمان تغییر کرده است. نسخهٔ فعلی را دوباره باز کن.", "PRODUCT_DRAFT_CHANGED", 409);
      if (submittingForReview) {
        const resubmitted = p.status === ReviewStatus.needs_edit;
        const reviewRound = resubmitted ? Math.max(
          await nextReviewRound(tx, "product", p.id),
          1 + await tx.notificationEvent.count({ where: { entityType: "product", entityId: p.id, type: "admin.content.product.submitted" } }),
        ) : 1;
        await persistContentSubmittedEvents(tx, {
          resubmitted,
          reviewRound,
          kind: "product",
          entityId: p.id,
          entitySlug: slug,
          title: typeof data.title === "string" ? data.title : p.title,
          ownerUserId: p.creatorId ?? userId,
          submittedByUserId: userId,
          targetHref: "/me/products/" + encodeURIComponent(slug),
          adminTargetHref: "/admin/products/" + encodeURIComponent(p.id),
        });
      }
    });
    updatedAt = version.toISOString();
  } else {
    await prisma.product.update({ where: { slug }, data: productData });
  }
  // The user-facing write is committed; media attribution may safely retry
  // on a later edit. It must not turn a successful write into a false error.
  try {
    await reassignUserManagedMediaOwnerFromValue({
      value: fields,
      userId,
      ownerType: "product",
      ownerId: p.id,
    });
  } catch {
    console.warn("Product saved; managed-media reassignment incomplete");
  }
  if (submittingForReview) await kickNotificationDispatch();
  return { ok: true as const, pendingReview: false as const, updatedAt };
}

export async function dbApplyApprovedProductEdit(input: {
  productSlug: string;
  ownerUserId: string;
  proposedFields: Record<string, unknown>;
}) {
  return dbUpdateProduct(
    input.productSlug,
    input.ownerUserId,
    input.proposedFields as Parameters<typeof dbUpdateProduct>[2],
    { bypassReview: true }
  );
}


export async function dbAddProductUpdate(
  slug: string,
  userId: string,
  input: { title?: string; type?: string; description?: string; body?: string; date?: string },
) {
  const p = await prisma.product.findUnique({ where: { slug }, select: { id: true, creatorId: true, ownerWorkspaceId: true, status: true, title: true, metadata: true } });
  if (!p) return { ok: false as const, status: 404, error: "Product not found" };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: p.ownerWorkspaceId, legacyOwnerUserId: p.creatorId }))) return { ok: false as const, status: 403, error: "Not your product" };
  if (isOwnerProductLocked(p.status)) return { ok: false as const, status: 409, error: "این محصول رد شده و ثبت به‌روزرسانی آن برای مالک ممنوع است." };

  const title = textValue(input.title);
  const description = textValue(input.description ?? input.body);
  if (!title || !description) return { ok: false as const, status: 400, error: "Title and description are required" };

  const meta = (p.metadata ?? {}) as Record<string, unknown>;
  const update: ProductUpdate = {
    id: `upd-${Date.now().toString(36)}`,
    title,
    type: textValue(input.type) || "گزارش پیشرفت",
    date: textValue(input.date) || faDateValue(new Date()),
    description,
  };
  const nextUpdates = [update, ...normalizeProductUpdates(meta.updates)];
  if (PUBLIC_REVIEW_STATUSES.includes(p.status)) {
    const queued = await queueContentEditRequest({
      contentType: "product",
      contentId: p.id,
      contentSlug: slug,
      contentTitle: p.title,
      ownerUserId: userId,
      proposedFields: { updates: nextUpdates },
      currentSnapshot: { updates: meta.updates ?? [] },
      highRiskFields: [],
    });
    return { ok: true as const, update, pendingReview: true as const, requestId: queued.requestId };
  }
  meta.updates = nextUpdates;
  await prisma.product.update({ where: { slug }, data: { metadata: meta as Prisma.InputJsonValue } });
  return { ok: true as const, update, pendingReview: false as const };
}

// ─── رونمایی‌های بعدی (لانچ‌های زمان‌بندی‌شده) ───────────────────────
export type UpcomingLaunch = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  cover: string;
  launchAt: string; // ISO
  waiters: number; // تعداد کسانی که یادآوریِ این لانچ را فعال کرده‌اند
  previewOnly: boolean; // محصول هنوز در صفحه عمومی فهرست نمی‌شود
};

// محصول‌های تأیید/منتشرشده‌ای که تاریخِ رونمایی‌شان در آینده است؛ مرتب بر اساس نزدیک‌ترین لانچ.
// «منتظران» از جدول نرمال‌شده یادآوری‌های لانچ شمرده می‌شوند.
export async function dbListUpcomingLaunches(limit = 8): Promise<UpcomingLaunch[]> {
  const safeLimit = Math.min(24, Math.max(1, Math.floor(limit)));
  const rows = await prisma.$queryRaw<Array<{
    slug: string;
    title: string;
    tagline: string | null;
    description: string | null;
    category: string | null;
    coverImage: string | null;
    metadata: Prisma.JsonValue;
    launchAt: Date;
    waiters: bigint;
    status: ReviewStatus;
  }>>(Prisma.sql`
    SELECT
      p.slug,
      p.title,
      p.tagline,
      p.description,
      p.category,
      p."coverImage",
      p.metadata,
      p.status,
      (p.metadata->>'launchAt')::timestamptz AS "launchAt",
      COUNT(r.id)::bigint AS waiters
    FROM products p
    LEFT JOIN launch_reminders r
      ON r."launchKey" = p.slug
     AND r.status IN ('active', 'retry', 'processing')
    WHERE (
        p.status IN ('approved'::"ReviewStatus", 'published'::"ReviewStatus")
        OR (
          p.status = 'pending_review'::"ReviewStatus"
          AND p.metadata->>'launchDecision' = 'scheduled'
          AND COALESCE(p.metadata->>'scheduledApprovalAt', '') = COALESCE(p.metadata->>'launchAt', '')
          AND COALESCE(p.metadata->>'scheduledApprovalAt', '') <> ''
        )
      )
      AND COALESCE(p.metadata->>'launchAt', '') ~ '^\d{4}-\d{2}-\d{2}T'
      AND (p.metadata->>'launchAt')::timestamptz > NOW()
    GROUP BY p.id
    ORDER BY "launchAt" ASC
    LIMIT ${safeLimit}
  `);
  return rows.map((p) => {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    return {
      slug: p.slug,
      name: p.title,
      tagline: p.tagline ?? (typeof meta.tagline === "string" ? meta.tagline : ""),
      description: p.description ?? (typeof meta.description === "string" ? meta.description : ""),
      category: p.category ?? (typeof meta.category === "string" ? meta.category : "محصول"),
      cover: p.coverImage ?? (typeof meta.coverImage === "string" ? meta.coverImage : ""),
      launchAt: p.launchAt.toISOString(),
      waiters: Number(p.waiters),
      previewOnly: p.status === ReviewStatus.pending_review,
    };
  });
}

export async function dbDeleteProduct(slug: string, userId: string) {
  const p = await prisma.product.findUnique({ where: { slug }, select: { creatorId: true, ownerWorkspaceId: true, status: true, metadata: true } });
  if (!p) return { ok: false as const, status: 404, error: "Product not found" };
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: p.ownerWorkspaceId, legacyOwnerUserId: p.creatorId }))) return { ok: false as const, status: 403, error: "Not your product" };
  if (PUBLIC_REVIEW_STATUSES.includes(p.status) || isOwnerProductLocked(p.status)) {
    const meta = (p.metadata ?? {}) as Record<string, unknown>;
    await prisma.product.update({
      where: { slug },
      data: {
        status: ReviewStatus.removed,
        metadata: { ...meta, removedAt: new Date().toISOString(), removedByUserId: userId, previousStatus: p.status } as Prisma.InputJsonValue,
      },
    });
    return { ok: true as const, softDeleted: true as const };
  }
  await prisma.product.delete({ where: { slug } });
  return { ok: true as const, softDeleted: false as const };
}

// emoji quick-reactions on products (one per logged-in user per product)
export async function dbAddReaction(
  slug: string,
  reactionKey: string,
  userId?: string,
  analyticsContext?: ProductMutationAnalyticsContext,
) {
  const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (!product) return { ok: false as const, error: "Product not found", status: 404 };
  if (!userId) return { ok: false as const, error: "Authentication required", status: 401 };
  if (!QUICK_REACTION_KEYS.includes(reactionKey as (typeof QUICK_REACTION_KEYS)[number])) {
    return { ok: false as const, error: "Reaction key is not allowed", status: 400 };
  }

  const requestId = mutationRequestId(analyticsContext);
  try {
    const result = await prisma.$transaction(async (tx) => {
      await lockProductMutationRequest(tx, requestId);
      const receipt = await findProductMutationReceipt(tx, requestId);
      if (receipt) {
        if (
          receipt.productId !== product.id ||
          receipt.userId !== userId ||
          receipt.interactionType !== "reaction"
        ) {
          return { conflict: true as const };
        }
        const metadata = receiptMetadata(receipt.metadata);
        const savedReaction = typeof metadata.reactionType === "string"
          ? metadata.reactionType
          : reactionKey;
        return {
          conflict: false as const,
          alreadyReacted: true,
          reactionKey: savedReaction,
          duplicateCommand: true,
        };
      }

      const existing = await tx.reaction.findUnique({
        where: { productId_userId: { productId: product.id, userId } },
        select: { reactionType: true },
      });
      if (existing) {
        return {
          conflict: false as const,
          alreadyReacted: true,
          reactionKey: existing.reactionType,
          duplicateCommand: false,
        };
      }

      await tx.reaction.create({
        data: { productId: product.id, reactionType: reactionKey, userId },
      });
      // Reaction counters are compatibility snapshots and must not advance
      // Product.updatedAt, which the admin list treats as content-edit time.
      await tx.$executeRaw(Prisma.sql`
        UPDATE "products"
        SET "reactionCount"="reactionCount"+1
        WHERE "id"=${product.id}
      `);
      await appendProductMutationEvent(tx, {
        requestId,
        productId: product.id,
        userId,
        interactionType: "reaction",
        transition: "created",
        context: analyticsContext,
        metadata: { reactionType: reactionKey },
      });
      return {
        conflict: false as const,
        alreadyReacted: false,
        reactionKey,
        duplicateCommand: false,
      };
    });

    if (result.conflict) {
      return { ok: false as const, error: "requestId already belongs to another command", status: 409 };
    }
    return { ok: true as const, ...result };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") {
      const existing = await prisma.reaction.findUnique({
        where: { productId_userId: { productId: product.id, userId } },
        select: { reactionType: true },
      });
      if (existing) {
        return {
          ok: true as const,
          alreadyReacted: true,
          reactionKey: existing.reactionType,
          duplicateCommand: true,
        };
      }
    }
    throw error;
  }
}

export async function dbGetUserReaction(slug: string, userId: string): Promise<string | null> {
  const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (!product) return null;
  const existing = await prisma.reaction.findUnique({
    where: { productId_userId: { productId: product.id, userId } },
    select: { reactionType: true },
  });
  return existing && QUICK_REACTION_KEYS.includes(existing.reactionType as (typeof QUICK_REACTION_KEYS)[number]) ? existing.reactionType : null;
}

export async function resolveUserName(userId: string | undefined, fallbackName?: string) {
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    if (user?.name?.trim()) return user.name.trim();
  }
  return fallbackName?.trim() || "کاربر رواج";
}

export async function resolveUserDisplay(userId: string | undefined, fallbackName?: string) {
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, avatar: true } });
    return {
      name: user?.name?.trim() || fallbackName?.trim() || "کاربر رواج",
      avatar: user?.avatar ?? undefined,
    };
  }
  return { name: fallbackName?.trim() || "کاربر رواج", avatar: undefined as string | undefined };
}

export async function dbAddDiscussion(
  slug: string,
  input: {
    question?: string;
    tag?: string;
    user?: string;
    role?: string;
    userId?: string;
    analyticsContext?: ProductMutationAnalyticsContext;
  },
) {
  const product = await prisma.product.findUnique({
    where: { slug },
    select: {
      id: true,
      creatorId: true,
      ownerWorkspaceId: true,
      status: true,
      metadata: true,
    },
  });
  if (!product) return { ok: false as const, error: "Product not found", status: 404 };
  if (!input.userId) return { ok: false as const, error: "Authentication required", status: 401 };
  const userId = input.userId;
  const question = input.question?.trim();
  const meta =
    product.metadata && typeof product.metadata === "object" && !Array.isArray(product.metadata)
      ? (product.metadata as Record<string, unknown>)
      : {};
  if (!PUBLIC_REVIEW_STATUSES.includes(product.status) || meta.allowDiscussions === false) {
    return { ok: false as const, error: "گفت‌وگوی این محصول در دسترس نیست.", status: 409 };
  }
  if (!question || question.length < 3 || question.length > 1000) {
    return { ok: false as const, error: "متن گفت‌وگو باید بین ۳ تا ۱۰۰۰ نویسه باشد.", status: 400 };
  }

  const userDisplay = await resolveUserDisplay(userId, input.user);
  const userName = userDisplay.name;
  const isMaker = await userCanManageOwnedEntity({
    userId: userId,
    ownerWorkspaceId: product.ownerWorkspaceId,
    legacyOwnerUserId: product.creatorId,
  });
  const requestId = mutationRequestId(input.analyticsContext);

  const result = await prisma.$transaction(async (tx) => {
    await lockProductMutationRequest(tx, requestId);
    const receipt = await findProductMutationReceipt(tx, requestId);
    if (receipt) {
      if (
        receipt.productId !== product.id ||
        receipt.userId !== userId ||
        receipt.interactionType !== "discussion"
      ) {
        return { conflict: true as const, discussion: null };
      }
      const metadata = receiptMetadata(receipt.metadata);
      const discussionId = typeof metadata.discussionId === "string" ? metadata.discussionId : "";
      const existing = discussionId
        ? await tx.discussion.findFirst({
            where: { id: discussionId, productId: product.id },
            select: {
              id: true,
              userName: true,
              userRole: true,
              question: true,
              tag: true,
              createdAt: true,
            },
          })
        : null;
      if (existing) return { conflict: false as const, discussion: existing };
    }

    const discussion = await tx.discussion.create({
      data: {
        productId: product.id,
        userId: userId,
        userName,
        userRole: isMaker ? "سازنده" : "کاربر",
        question,
        tag: input.tag?.trim().slice(0, 40) || "سوال",
        moderationStatus: "published",
      },
      select: {
        id: true,
        userName: true,
        userRole: true,
        question: true,
        tag: true,
        createdAt: true,
      },
    });
    await appendProductMutationEvent(tx, {
      requestId,
      productId: product.id,
      userId: userId,
      interactionType: "discussion",
      transition: "created",
      context: input.analyticsContext,
      metadata: { discussionId: discussion.id },
    });
    return { conflict: false as const, discussion };
  });

  if (result.conflict || !result.discussion) {
    return { ok: false as const, error: "requestId already belongs to another command", status: 409 };
  }
  const discussion = result.discussion;
  const plusBadge = (await resolvePersonalUserPlusBadges([userId])).get(userId) === true;
  return {
    ok: true as const,
    data: {
      id: discussion.id,
      user: discussion.userName,
      avatar: userDisplay.avatar,
      plusBadge,
      role: discussion.userRole,
      question: discussion.question,
      tags: [discussion.tag ?? "سوال"],
      likes: 0,
      likedByMe: false,
      isMine: true,
      time: "همین الان",
      replies: [],
    },
  };
}

// همه گفت‌وگوهایی که این کاربر در صفحات محصول‌ها ثبت کرده (برای داشبورد)
// موجودیتِ یک گفت‌وگو را تشخیص می‌دهد (محصول/نیاز/همراهی) تا لینک داشبورد درست باشد
type DiscussionEntityRow = {
  product?: { slug: string; title: string; creatorId?: string | null; ownerWorkspaceId?: string | null; status?: ReviewStatus; metadata?: Prisma.JsonValue } | null;
  need?: { slug: string; title: string; authorUserId?: string | null; ownerWorkspaceId?: string | null; status?: ReviewStatus; metadata?: Prisma.JsonValue } | null;
  campaign?: { slug: string; title: string; creatorId?: string | null; ownerWorkspaceId?: string | null; status?: ReviewStatus; lifecycleStatus?: string; discussionsClosed?: boolean } | null;
};
function resolveDiscussionEntity(d: DiscussionEntityRow): { entityType: "product" | "need" | "campaign"; entitySlug: string; entityName: string } | null {
  if (d.product) return { entityType: "product", entitySlug: d.product.slug, entityName: d.product.title };
  if (d.need) return { entityType: "need", entitySlug: d.need.slug, entityName: d.need.title };
  if (d.campaign) return { entityType: "campaign", entitySlug: d.campaign.slug, entityName: d.campaign.title };
  return null;
}

const discussionEntitySelect = {
  product: { select: { slug: true, title: true, creatorId: true, ownerWorkspaceId: true, status: true, metadata: true } },
  need: { select: { slug: true, title: true, authorUserId: true, ownerWorkspaceId: true, status: true, metadata: true } },
  campaign: { select: { slug: true, title: true, creatorId: true, ownerWorkspaceId: true, status: true, lifecycleStatus: true, discussionsClosed: true } },
} satisfies Prisma.DiscussionSelect;

const discussionActivitySelect = {
  ...discussionContentSelect,
  ...discussionEntitySelect,
  replies: { select: { id: true } },
} satisfies Prisma.DiscussionSelect;

export async function dbListUserDiscussions(userId: string) {
  const [rows, unreadMap] = await Promise.all([
    prisma.discussion.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: discussionActivitySelect,
    }),
    dbUnreadReplyDiscussionIds(userId),
  ]);
  return rows
    .map((d) => {
      const e = resolveDiscussionEntity(d);
      if (!e) return null;
      return { id: d.id, question: d.question, tag: d.tag ?? "سوال", createdAt: d.createdAt.toISOString(), ...e, replyCount: d.replies.length, unreadReplies: unreadMap[d.id] ?? 0 };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

// ── لایک گفت‌وگو (با EntityInteraction، بدون migration) ──────────────
const DISCUSSION_LIKE = { entityType: "discussion", type: "like" } as const;

export async function dbToggleDiscussionLike(
  userId: string,
  discussionId: string,
  input: {
    productSlug?: string;
    desiredState?: boolean;
    analyticsContext?: ProductMutationAnalyticsContext;
  } = {},
) {
  if (!discussionId) {
    return { ok: false as const, status: 400, error: "Discussion id required" };
  }

  const requestId = mutationRequestId(input.analyticsContext);
  const result = await prisma.$transaction(async (tx) => {
    await lockProductMutationRequest(tx, requestId);

    const discussion = await tx.discussion.findFirst({
      where: { id: discussionId, moderationStatus: "published", deletedAt: null },
      select: { id: true, productId: true, product: { select: { slug: true } } },
    });
    if (
      !discussion ||
      !discussion.productId ||
      (input.productSlug && discussion.product?.slug !== input.productSlug)
    ) {
      return { missing: true as const };
    }

    const receipt = await findProductMutationReceipt(tx, requestId);
    if (receipt) {
      if (
        receipt.productId !== discussion.productId ||
        receipt.userId !== userId ||
        receipt.interactionType !== "discussion_like"
      ) {
        return { conflict: true as const };
      }
      const active = await tx.entityInteraction.findFirst({
        where: { userId, ...DISCUSSION_LIKE, slug: discussionId },
        select: { id: true },
      });
      const likes = await tx.entityInteraction.count({
        where: { ...DISCUSSION_LIKE, slug: discussionId },
      });
      return {
        ok: true as const,
        liked: Boolean(active),
        likes,
        duplicateCommand: true,
      };
    }

    await tx.$queryRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`discussion-like:${userId}:${discussionId}`}))`,
    );
    const existing = await tx.entityInteraction.findFirst({
      where: { userId, ...DISCUSSION_LIKE, slug: discussionId },
      select: { id: true },
    });
    const desiredState =
      typeof input.desiredState === "boolean" ? input.desiredState : !existing;
    let transition = "unchanged";

    if (desiredState && !existing) {
      await tx.entityInteraction.create({
        data: { userId, ...DISCUSSION_LIKE, slug: discussionId },
      });
      transition = "added";
    } else if (!desiredState && existing) {
      await tx.entityInteraction.delete({ where: { id: existing.id } });
      transition = "removed";
    }

    await appendProductMutationEvent(tx, {
      requestId,
      productId: discussion.productId,
      userId,
      interactionType: "discussion_like",
      transition,
      context: input.analyticsContext,
      metadata: { discussionId, desiredState },
    });
    const likes = await tx.entityInteraction.count({
      where: { ...DISCUSSION_LIKE, slug: discussionId },
    });
    return {
      ok: true as const,
      liked: desiredState,
      likes,
      duplicateCommand: false,
    };
  });

  if ("missing" in result) {
    return { ok: false as const, status: 404, error: "Discussion not found for this product" };
  }
  if ("conflict" in result) {
    return { ok: false as const, status: 409, error: "requestId already belongs to another command" };
  }
  return result;
}

// شمار لایک هر گفت‌وگو + لایک‌شدن توسط کاربر فعلی
export async function dbDiscussionLikeInfo(discussionIds: string[], userId?: string) {
  return discussionLikeInfo(discussionIds, userId);
}

export async function dbProductDiscussionMatches(productSlug: string, discussionId: string) {
  const slug = decodeSlug(productSlug);
  if (!slug || !discussionId) return false;
  const row = await prisma.discussion.findFirst({
    where: {
      id: discussionId,
      product: { is: { slug } },
    },
    select: { id: true },
  });
  return Boolean(row);
}

export async function dbUpdateDiscussion(userId: string, discussionId: string, question: string) {
  const d = await prisma.discussion.findUnique({ where: { id: discussionId }, select: { userId: true } });
  if (!d) return { ok: false as const, status: 404, error: "Discussion not found" };
  if (d.userId !== userId) return { ok: false as const, status: 403, error: "Not your discussion" };
  const q = question.trim();
  if (q.length < 3 || q.length > 1000) return { ok: false as const, status: 400, error: "متن گفت‌وگو باید بین ۳ تا ۱۰۰۰ نویسه باشد." };
  await prisma.discussion.update({ where: { id: discussionId }, data: { question: q }, select: { id: true } });
  return { ok: true as const };
}

export async function dbDeleteDiscussion(userId: string, discussionId: string) {
  const d = await prisma.discussion.findUnique({
    where: { id: discussionId },
    select: {
      userId: true,
      product: { select: { creatorId: true } },
      need: { select: { authorUserId: true } },
      campaign: { select: { creatorId: true } },
    },
  });
  if (!d) return { ok: false as const, status: 404, error: "گفت‌وگو پیدا نشد." };
  const entityOwnerId = d.product?.creatorId ?? d.need?.authorUserId ?? d.campaign?.creatorId ?? null;
  if (d.userId !== userId && entityOwnerId !== userId) return { ok: false as const, status: 403, error: "اجازه حذف این گفت‌وگو را نداری." };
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

// گفت‌وگوهایی که کاربر لایک کرده (برای داشبورد) — محصول/نیاز/همراهی
export async function dbListUserLikedDiscussions(userId: string) {
  const likes = await prisma.entityInteraction.findMany({
    where: { userId, ...DISCUSSION_LIKE },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { slug: true },
  });
  const ids = likes.map((l) => l.slug);
  if (ids.length === 0) return [];
  const rows = await prisma.discussion.findMany({
    where: { id: { in: ids } },
    select: discussionActivitySelect,
  });
  const byId = new Map(rows.map((d) => [d.id, d]));
  return ids
    .map((id) => byId.get(id))
    .map((d) => {
      if (!d) return null;
      const e = resolveDiscussionEntity(d);
      if (!e) return null;
      return { id: d.id, question: d.question, tag: d.tag ?? "سوال", createdAt: d.createdAt.toISOString(), ...e, replyCount: d.replies.length };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

// پاسخ‌هایی که کاربر ثبت کرده (برای داشبورد)
export async function dbListUserReplies(userId: string) {
  const rows = await prisma.discussionReply.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { discussion: { select: { id: true, question: true, ...discussionEntitySelect } } },
  });
  return rows
    .map((r) => {
      const e = resolveDiscussionEntity(r.discussion);
      if (!e) return null;
      return {
        id: r.id,
        discussionId: r.discussion.id,
        question: r.discussion.question,
        text: r.text,
        createdAt: r.createdAt.toISOString(),
        ...e,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

export async function dbListWorkspaceProductBadges(workspaceId: string, limit = 6): Promise<ProductBadge[]> {
  const rows = await prisma.product.findMany({
    where: { ownerWorkspaceId: workspaceId, status: { in: PUBLIC_REVIEW_STATUSES } },
    select: { metadata: true, tags: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    take: 50,
  });
  const maxBadges = Math.min(12, Math.max(1, limit));
  const badges: ProductBadge[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const meta = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? row.metadata as PublicProductMetadata
      : {};
    for (const badge of normalizeProductBadges(meta.badges, row.tags)) {
      const key = `${badge.title}|${badge.type ?? ""}|${badge.imageUrl ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      badges.push(badge);
      if (badges.length >= maxBadges) return badges;
    }
  }

  return badges;
}

// ── گفت‌وگوهای نیاز (DB-backed، مثل محصول/کمپین) ──────────────────────
export type EntityDiscussion = Awaited<ReturnType<typeof getEntityDiscussionPage>>["discussions"][number];

export async function dbGetNeedDiscussions(slug: string, userId?: string): Promise<EntityDiscussion[]> {
  return (await getEntityDiscussionPage("need", slug, { userId })).discussions;
}

export async function dbAddNeedDiscussion(
  slug: string,
  input: { question?: string; tag?: string; user?: string; role?: string; userId?: string },
) {
  const need = await prisma.need.findUnique({ where: { slug }, select: { id: true, authorUserId: true, ownerWorkspaceId: true, status: true, metadata: true } });
  if (!need) return { ok: false as const, error: "Need not found", status: 404 };
  const needMeta = need.metadata && typeof need.metadata === "object" && !Array.isArray(need.metadata) ? need.metadata as Record<string, unknown> : {};
  if (!PUBLIC_REVIEW_STATUSES.includes(need.status) || needMeta.allowPublic === false || needMeta.allowDiscussions === false) return { ok: false as const, error: "گفت‌وگوی این نیاز در دسترس نیست.", status: 409 };
  const question = input.question?.trim();
  if (!question || question.length < 3 || question.length > 1000) return { ok: false as const, error: "متن گفت‌وگو باید بین ۳ تا ۱۰۰۰ نویسه باشد.", status: 400 };
  const userDisplay = await resolveUserDisplay(input.userId, input.user);
  const userName = userDisplay.name;
  const isMaker = Boolean(input.userId) && await userCanManageOwnedEntity({
    userId: input.userId!,
    ownerWorkspaceId: need.ownerWorkspaceId,
    legacyOwnerUserId: need.authorUserId,
  });
  const d = await prisma.discussion.create({
    data: { needId: need.id, userId: input.userId ?? null, userName, userRole: isMaker ? "سازنده" : "کاربر", question, tag: input.tag?.trim().slice(0, 40) || "سوال", moderationStatus: "published" },
    select: { ...discussionContentSelect, userRole: true },
  });
  const plusBadge = input.userId
    ? (await resolvePersonalUserPlusBadges([input.userId])).get(input.userId) === true
    : false;
  return {
    ok: true as const,
    data: {
      id: d.id,
      user: d.userName ?? "کاربر رواج",
      avatar: userDisplay.avatar,
      plusBadge,
      role: d.userRole ?? "کاربر",
      question: d.question,
      tags: [d.tag ?? "سوال"],
      likes: 0,
      likedByMe: false,
      isMine: true,
      time: "همین الان",
      replies: [] as EntityDiscussion["replies"],
    },
  };
}

export async function dbAddReply(
  slug: string,
  discussionId: string,
  input: { text?: string; user?: string; role?: string; userId?: string }
) {
  if (!input.userId) return { ok: false as const, error: "برای ثبت پاسخ ابتدا وارد شو.", status: 401 };
  const text = input.text?.trim();
  if (!text || text.length < 2 || text.length > 1000) return { ok: false as const, error: "متن پاسخ باید بین ۲ تا ۱۰۰۰ نویسه باشد.", status: 400 };
  const discussion = await prisma.discussion.findUnique({
    where: { id: discussionId },
    select: { ...discussionEntitySelect, userId: true, deletedAt: true, moderationStatus: true },
  });
  if (!discussion) return { ok: false as const, error: "گفت‌وگو پیدا نشد.", status: 404 };
  if (discussion.deletedAt || discussion.moderationStatus !== "published") return { ok: false as const, error: "این گفت‌وگو قابل پاسخ نیست.", status: 409 };
  const entity = resolveDiscussionEntity(discussion);
  if (!entity || entity.entitySlug !== slug) return { ok: false as const, error: "گفت‌وگو متعلق به این صفحه نیست.", status: 404 };
  const productMeta = discussion.product?.metadata && typeof discussion.product.metadata === "object" && !Array.isArray(discussion.product.metadata) ? discussion.product.metadata as Record<string, unknown> : {};
  const needMeta = discussion.need?.metadata && typeof discussion.need.metadata === "object" && !Array.isArray(discussion.need.metadata) ? discussion.need.metadata as Record<string, unknown> : {};
  if (discussion.product && (!discussion.product.status || !PUBLIC_REVIEW_STATUSES.includes(discussion.product.status) || productMeta.allowDiscussions === false)) return { ok: false as const, error: "این محصول قابل گفت‌وگو نیست.", status: 409 };
  if (discussion.need && (!discussion.need.status || !PUBLIC_REVIEW_STATUSES.includes(discussion.need.status) || needMeta.allowPublic === false || needMeta.allowDiscussions === false)) return { ok: false as const, error: "این نیاز قابل گفت‌وگو نیست.", status: 409 };

  const ownerWorkspaceId = discussion.product?.ownerWorkspaceId ?? discussion.need?.ownerWorkspaceId ?? discussion.campaign?.ownerWorkspaceId ?? null;
  const legacyOwnerUserId = discussion.product?.creatorId ?? discussion.need?.authorUserId ?? discussion.campaign?.creatorId ?? null;
  const isMaker = await userCanManageOwnedEntity({
    userId: input.userId,
    ownerWorkspaceId,
    legacyOwnerUserId,
  });
  if (discussion.campaign && (!discussion.campaign.status || !PUBLIC_REVIEW_STATUSES.includes(discussion.campaign.status) || (discussion.campaign.discussionsClosed && !isMaker))) return { ok: false as const, error: "گفت‌وگوهای این همراهی بسته هستند.", status: 409 };

  const userDisplay = await resolveUserDisplay(input.userId, input.user);
  const userName = userDisplay.name;
  const reply = await prisma.discussionReply.create({
    data: {
      discussionId,
      userId: input.userId ?? null,
      userName,
      userRole: isMaker ? "سازنده" : "کاربر",
      text,
    },
  });

  // اگر پاسخ‌دهنده خودِ صاحب گفت‌وگو نباشد، برای صاحب گفت‌وگو اعلان بساز
  if (discussion.userId && discussion.userId !== input.userId) {
    const e = resolveDiscussionEntity(discussion);
    await dbCreateNotification({
      userId: discussion.userId,
      type: "reply",
      actorName: userName,
      title: `${userName} به گفت‌وگوی تو پاسخ داد`,
      body: text.slice(0, 120),
      entityType: e?.entityType ?? null,
      entitySlug: e?.entitySlug ?? null,
      discussionId,
    });
  }

  const plusBadge = (await resolvePersonalUserPlusBadges([input.userId])).get(input.userId) === true;
  return {
    ok: true as const,
    data: {
      id: reply.id,
      user: reply.userName,
      avatar: userDisplay.avatar,
      plusBadge,
      role: reply.userRole,
      text: reply.text,
      time: "همین الان",
      isMine: true,
    },
  };
}

