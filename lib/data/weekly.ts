import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  firstGalleryImage,
  resolveProductCover,
  type PublicProductMetadata,
} from "@/lib/data/products";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { getWeeklyDiscoverySettings, MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT } from "@/lib/data/weekly-discovery-settings";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

export type WeeklyDiscoveryItem = {
  id: number;
  type: "product" | "idea" | "campaign";
  slug: string;
  href: string;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  emoji: string;
  image: string;
  imageTone: string;
};

export type WeeklyDiscoverySnapshot = {
  items: WeeklyDiscoveryItem[];
  failedSources: string[];
  primarySourcesAvailable: number;
};

type Captured<T> = {
  ok: boolean;
  data: T;
};

const WEEKLY_SOURCE_TIMEOUT_MS = 6500;

class WeeklySourceTimeoutError extends Error {
  constructor(source: string) {
    super(`Weekly discovery source timed out: ${source}`);
    this.name = "WeeklySourceTimeoutError";
  }
}

function withSourceTimeout<T>(source: string, task: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new WeeklySourceTimeoutError(source)), WEEKLY_SOURCE_TIMEOUT_MS);
    task.then(
      (value) => {
        clearTimeout(timeoutId);
        resolve(value);
      },
      (error) => {
        clearTimeout(timeoutId);
        reject(error);
      },
    );
  });
}

function prismaFailureDetails(error: unknown) {
  if (!error || typeof error !== "object") return { code: undefined, message: String(error ?? "unknown") };
  const candidate = error as { code?: unknown; message?: unknown };
  return {
    code: typeof candidate.code === "string" ? candidate.code : undefined,
    message: typeof candidate.message === "string" ? candidate.message : "unknown",
  };
}

async function captureSource<T>(source: string, task: Promise<T>, fallback: T): Promise<Captured<T>> {
  try {
    return { ok: true, data: await withSourceTimeout(source, task) };
  } catch (error) {
    const details = prismaFailureDetails(error);
    console.error("Weekly discovery source failed", {
      source,
      prismaCode: details.code,
      error: details.message,
    });
    return { ok: false, data: fallback };
  }
}

const weeklyProductSelect = {
  id: true,
  slug: true,
  title: true,
  creatorName: true,
  tagline: true,
  description: true,
  reactionCount: true,
  saveCount: true,
  viewCount: true,
  coverImage: true,
  gallery: true,
  metadata: true,
} satisfies Prisma.ProductSelect;

const weeklyNeedSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  wantsCount: true,
  followerCount: true,
  willingToPayCount: true,
  metadata: true,
} satisfies Prisma.NeedSelect;

const weeklyCampaignSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  supporterCount: true,
  currentAmount: true,
  metadata: true,
} satisfies Prisma.CampaignSelect;

function metadataCover(metadata: unknown): string {
  const meta = (metadata ?? {}) as Record<string, unknown>;
  for (const value of [meta.coverImage, meta.cover, meta.image]) {
    if (isTrustedPersistedMediaUrl(value)) return String(value).trim();
  }
  return firstGalleryImage(meta.gallery);
}

// Only the columns used by the page are selected. This keeps the public page
// available when production is one optional-column migration behind the
// generated Prisma client. Each source also fails independently, so a broken
// discussion/campaign query cannot blank products and needs.
export async function dbGetWeeklyDiscoverySnapshot(): Promise<WeeklyDiscoverySnapshot> {
  const [productsResult, needsResult, campaignsResult, productDiscussionsResult, needDiscussionsResult, campaignDiscussionsResult] = await Promise.all([
    captureSource(
      "products",
      prisma.product.findMany({
        where: { status: { in: PUBLIC_REVIEW_STATUSES } },
        orderBy: [{ viewCount: "desc" }, { reactionCount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyProductSelect,
      }),
      [],
    ),
    captureSource(
      "needs",
      prisma.need.findMany({
        where: { status: { in: PUBLIC_REVIEW_STATUSES } },
        orderBy: [{ wantsCount: "desc" }, { followerCount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyNeedSelect,
      }),
      [],
    ),
    captureSource(
      "campaigns",
      prisma.campaign.findMany({
        where: { status: { in: PUBLIC_REVIEW_STATUSES } },
        orderBy: [{ supporterCount: "desc" }, { currentAmount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyCampaignSelect,
      }),
      [],
    ),
    captureSource(
      "product-discussions",
      prisma.discussion.groupBy({
        by: ["productId"],
        where: { productId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
    captureSource(
      "need-discussions",
      prisma.discussion.groupBy({
        by: ["needId"],
        where: { needId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
    captureSource(
      "campaign-discussions",
      prisma.discussion.groupBy({
        by: ["campaignId"],
        where: { campaignId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
  ]);

  const prodCommentOf = new Map(productDiscussionsResult.data.map((row) => [row.productId, row._count._all]));
  const needCommentOf = new Map(needDiscussionsResult.data.map((row) => [row.needId, row._count._all]));
  const campCommentOf = new Map(campaignDiscussionsResult.data.map((row) => [row.campaignId, row._count._all]));

  const items: WeeklyDiscoveryItem[] = [];
  let id = 1;

  for (const product of productsResult.data) {
    const meta = (product.metadata ?? {}) as PublicProductMetadata;
    items.push({
      id: id++,
      type: "product",
      slug: product.slug,
      href: `/products/${product.slug}`,
      title: product.title,
      creator: product.creatorName ?? "سازندهٔ رواج",
      description: product.tagline || product.description?.slice(0, 90) || "محصول رواج",
      likes: product.reactionCount + product.saveCount,
      views: product.viewCount,
      comments: prodCommentOf.get(product.id) ?? 0,
      buyIntent: product.saveCount,
      growth: 0,
      emoji: "📦",
      image: resolveProductCover(product.coverImage, product.gallery, meta),
      imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
    });
  }

  for (const need of needsResult.data) {
    items.push({
      id: id++,
      type: "idea",
      slug: need.slug,
      href: `/needs/${need.slug}`,
      title: need.title,
      creator: "جامعهٔ رواج",
      description: need.description?.slice(0, 90) || "نیاز کاربران",
      likes: need.wantsCount,
      views: need.wantsCount + need.followerCount,
      comments: needCommentOf.get(need.id) ?? 0,
      buyIntent: need.willingToPayCount,
      growth: 0,
      emoji: "💡",
      image: metadataCover(need.metadata),
      imageTone: "from-sky-100 via-violet-50 to-fuchsia-50",
    });
  }

  for (const campaign of campaignsResult.data) {
    const meta = (campaign.metadata ?? {}) as Record<string, unknown>;
    items.push({
      id: id++,
      type: "campaign",
      slug: campaign.slug,
      href: `/hamrahi/${campaign.slug}`,
      title: campaign.title,
      creator: (meta.maker as string) || "سازندهٔ رواج",
      description: campaign.summary || campaign.description?.slice(0, 90) || "کمپین همراهی",
      likes: campaign.supporterCount,
      views: campaign.supporterCount,
      comments: campCommentOf.get(campaign.id) ?? 0,
      buyIntent: campaign.supporterCount,
      growth: 0,
      emoji: "🚀",
      image: metadataCover(meta),
      imageTone: "from-emerald-100 via-violet-50 to-sky-50",
    });
  }

  const sourceResults = [
    ["products", productsResult.ok],
    ["needs", needsResult.ok],
    ["campaigns", campaignsResult.ok],
    ["product-discussions", productDiscussionsResult.ok],
    ["need-discussions", needDiscussionsResult.ok],
    ["campaign-discussions", campaignDiscussionsResult.ok],
  ] as const;

  return {
    items: items.sort((a, b) => b.likes - a.likes),
    failedSources: sourceResults.filter(([, ok]) => !ok).map(([source]) => source),
    primarySourcesAvailable: [productsResult.ok, needsResult.ok, campaignsResult.ok].filter(Boolean).length,
  };
}

export async function dbGetWeeklyDiscoveryCandidates(): Promise<WeeklyDiscoveryItem[]> {
  return (await dbGetWeeklyDiscoverySnapshot()).items;
}

export async function dbGetWeeklyDiscovery(): Promise<WeeklyDiscoveryItem[]> {
  const [snapshot, settings] = await Promise.all([
    dbGetWeeklyDiscoverySnapshot(),
    getWeeklyDiscoverySettings(),
  ]);
  return snapshot.items.slice(0, settings.displayLimit);
}
