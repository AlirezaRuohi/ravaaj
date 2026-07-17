import { prisma } from "@/lib/db/prisma";
import {
  getWeeklyDiscoverySettings,
  MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
} from "@/lib/data/weekly-discovery-settings";
import {
  resolveProductCover,
  type PublicProductMetadata,
} from "@/lib/data/products";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";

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
  growth: number;
  emoji: string;
  image: string;
  imageTone: string;
};

export type WeeklyDiscoverySnapshot = {
  items: WeeklyDiscoveryItem[];
  failedSources: WeeklyDiscoverySource[];
  primarySourcesAvailable: number;
};

type WeeklyDiscoverySource =
  | "products"
  | "needs"
  | "campaigns"
  | "product-discussions"
  | "need-discussions"
  | "campaign-discussions";

type CapturedSource<T> = {
  source: WeeklyDiscoverySource;
  data: T;
  available: boolean;
};

const WEEKLY_SOURCE_TIMEOUT_MS = 4_000;

const weeklyProductSelect = {
  id: true,
  slug: true,
  title: true,
  tagline: true,
  description: true,
  creatorName: true,
  coverImage: true,
  gallery: true,
  metadata: true,
  viewCount: true,
  reactionCount: true,
  saveCount: true,
} as const;

const weeklyNeedSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  metadata: true,
  wantsCount: true,
  followerCount: true,
} as const;

const weeklyCampaignSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  metadata: true,
  supporterCount: true,
  currentAmount: true,
} as const;

function withSourceTimeout<T>(task: Promise<T>, source: WeeklyDiscoverySource): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`Weekly discovery source timed out: ${source}`));
    }, WEEKLY_SOURCE_TIMEOUT_MS);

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

async function captureSource<T>(
  source: WeeklyDiscoverySource,
  task: () => Promise<T>,
  fallback: T,
): Promise<CapturedSource<T>> {
  try {
    return {
      source,
      data: await withSourceTimeout(task(), source),
      available: true,
    };
  } catch (error) {
    console.error("Weekly discovery source failed", { source, error });
    return { source, data: fallback, available: false };
  }
}

function metadataCover(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const metadata = value as Record<string, unknown>;
  const candidates = [
    metadata.coverImage,
    metadata.cover,
    metadata.image,
    metadata.imageUrl,
    metadata.thumbnail,
  ];

  for (const candidate of candidates) {
    if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
  }

  const gallery = metadata.gallery;
  if (!Array.isArray(gallery)) return "";
  for (const item of gallery) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const candidate = record.src ?? record.url;
    if (isTrustedPersistedMediaUrl(candidate)) return String(candidate).trim();
  }
  return "";
}

function discussionCountMap<T extends { _count: { _all: number } }>(
  rows: T[],
  keyOf: (row: T) => string | null,
) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key) counts.set(key, row._count._all);
  }
  return counts;
}

export async function dbGetWeeklyDiscoverySnapshot(): Promise<WeeklyDiscoverySnapshot> {
  const [products, needs, campaigns, productDiscussions, needDiscussions, campaignDiscussions] = await Promise.all([
    captureSource(
      "products",
      () => prisma.product.findMany({
        where: { status: { in: ["approved", "published"] } },
        orderBy: [{ viewCount: "desc" }, { reactionCount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyProductSelect,
      }),
      [],
    ),
    captureSource(
      "needs",
      () => prisma.need.findMany({
        where: { status: { in: ["approved", "published"] } },
        orderBy: [{ wantsCount: "desc" }, { followerCount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyNeedSelect,
      }),
      [],
    ),
    captureSource(
      "campaigns",
      () => prisma.campaign.findMany({
        where: { status: { in: ["approved", "published"] } },
        orderBy: [{ supporterCount: "desc" }, { currentAmount: "desc" }],
        take: MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT,
        select: weeklyCampaignSelect,
      }),
      [],
    ),
    captureSource(
      "product-discussions",
      () => prisma.discussion.groupBy({
        by: ["productId"],
        where: { productId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
    captureSource(
      "need-discussions",
      () => prisma.discussion.groupBy({
        by: ["needId"],
        where: { needId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
    captureSource(
      "campaign-discussions",
      () => prisma.discussion.groupBy({
        by: ["campaignId"],
        where: { campaignId: { not: null } },
        _count: { _all: true },
      }),
      [],
    ),
  ]);

  const productCommentOf = discussionCountMap(productDiscussions.data, (row) => row.productId);
  const needCommentOf = discussionCountMap(needDiscussions.data, (row) => row.needId);
  const campaignCommentOf = discussionCountMap(campaignDiscussions.data, (row) => row.campaignId);

  const items: WeeklyDiscoveryItem[] = [];
  let id = 1;

  for (const product of products.data) {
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
      comments: productCommentOf.get(product.id) ?? 0,
      growth: 0,
      emoji: "📦",
      image: resolveProductCover(product.coverImage, product.gallery, meta),
      imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
    });
  }

  for (const need of needs.data) {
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
      growth: 0,
      emoji: "💡",
      image: metadataCover(need.metadata),
      imageTone: "from-sky-100 via-violet-50 to-fuchsia-50",
    });
  }

  for (const campaign of campaigns.data) {
    const metadata = (campaign.metadata ?? {}) as Record<string, unknown>;
    items.push({
      id: id++,
      type: "campaign",
      slug: campaign.slug,
      href: `/hamrahi/${campaign.slug}`,
      title: campaign.title,
      creator: typeof metadata.maker === "string" && metadata.maker.trim()
        ? metadata.maker.trim()
        : "سازندهٔ رواج",
      description: campaign.summary || campaign.description?.slice(0, 90) || "کمپین همراهی",
      likes: campaign.supporterCount,
      views: campaign.supporterCount,
      comments: campaignCommentOf.get(campaign.id) ?? 0,
      growth: 0,
      emoji: "🚀",
      image: metadataCover(campaign.metadata),
      imageTone: "from-emerald-100 via-violet-50 to-sky-50",
    });
  }

  const captures = [products, needs, campaigns, productDiscussions, needDiscussions, campaignDiscussions];
  const failedSources = captures
    .filter((capture) => !capture.available)
    .map((capture) => capture.source);
  const primarySourcesAvailable = [products, needs, campaigns]
    .filter((capture) => capture.available)
    .length;

  return {
    items: items.sort((a, b) => b.likes - a.likes || b.views - a.views || a.id - b.id),
    failedSources,
    primarySourcesAvailable,
  };
}

// کاندیدهای کامل «جعبه کشف هفتگی» را از دادهٔ واقعی می‌سازد.
export async function dbGetWeeklyDiscoveryCandidates(): Promise<WeeklyDiscoveryItem[]> {
  const snapshot = await dbGetWeeklyDiscoverySnapshot();
  return snapshot.items;
}

export async function dbGetWeeklyDiscovery(): Promise<WeeklyDiscoveryItem[]> {
  const [snapshot, settings] = await Promise.all([
    dbGetWeeklyDiscoverySnapshot(),
    getWeeklyDiscoverySettings(),
  ]);
  return snapshot.items.slice(0, settings.displayLimit);
}
