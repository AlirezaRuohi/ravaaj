import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCountProducts } from "@/lib/data/products";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { unstable_cache } from "next/cache";

export type HomeHeroConfig = {
  badge?: string;
  title?: string;
  description?: string;
  visualSrc?: string;
  primaryCtaLabel?: string;
  discoverHref?: string;
};

export type HomeSectionConfig = {
  title?: string;
  description?: string;
  visible?: boolean;
  items?: HomeSectionItem[];
};

export type HomeSectionItem = {
  title: string;
  description?: string;
  meta?: string;
  label?: string;
  helper?: string;
  cta?: string;
  href?: string;
  imageSrc?: string;
  imageAlt?: string;
  audience?: "maker" | "user";
};

export type HomeTodayItem = {
  id: string;
  title: string;
  label: string;
  href: string;
  displayOrder: number;
};

export type HomePromotion = {
  id: string;
  title: string;
  description: string;
  code?: string;
  valueLabel?: string;
  href: string;
};

export type HomeLandingConfig = {
  hero: HomeHeroConfig | null;
  sections: {
    categories: HomeSectionConfig;
    howItWorks: HomeSectionConfig;
    promoCards: HomeSectionConfig;
    community: HomeSectionConfig;
  };
  todayItems: HomeTodayItem[];
  promotions: HomePromotion[];
  communityStats: Array<{ label: string; value: number }>;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function number(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function safeInternalHref(value: unknown) {
  const href = text(value, 300);
  return href.startsWith("/") && !href.startsWith("//") ? href : "";
}

function isActiveStatus(value: string | null | undefined) {
  return ["active", "approved", "published", "scheduled"].includes(String(value ?? "").toLowerCase());
}

type CmsRow = { status: string | null; data: unknown };

function parsedTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value.trim());
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function isCmsRowCurrentlyVisible(row: CmsRow, now = Date.now()) {
  if (!isActiveStatus(row.status)) return false;
  const data = object(row.data);
  const startValue = data.startsAt ?? data.startAt ?? data.scheduledAt ?? data.publishAt;
  const endValue = data.endsAt ?? data.endAt ?? data.expiresAt;
  const start = parsedTimestamp(startValue);
  const end = parsedTimestamp(endValue);
  if (typeof startValue === "string" && startValue.trim() && start === null) return false;
  if (typeof endValue === "string" && endValue.trim() && end === null) return false;
  if (end !== null && end <= now) return false;
  if (start !== null && start > now) return false;
  // A scheduled record without a machine-readable start time must not leak early.
  if (String(row.status).toLowerCase() === "scheduled" && start === null) return false;
  return true;
}

function heroFromRows(rows: Array<{ data: unknown }>): HomeHeroConfig | null {
  const row = rows.find((item) => {
    const data = object(item.data);
    return ["landing", "home", "homepage", "hero"].includes(text(data.placement).toLowerCase());
  });
  if (!row) return null;
  const data = object(row.data);
  const visual = text(data.image || data.imageUrl || data.visualSrc, 1000);
  return {
    badge: text(data.badge || data.label, 100) || undefined,
    title: text(data.title, 160) || undefined,
    description: text(data.description || data.subtitle, 700) || undefined,
    visualSrc: isTrustedPersistedMediaUrl(visual) ? visual : undefined,
    primaryCtaLabel: text(data.cta || data.ctaLabel, 80) || undefined,
    discoverHref: safeInternalHref(data.link || data.href || data.ctaHref) || undefined,
  };
}

function sectionFromRows(rows: Array<{ data: unknown }>, placements: string[]): HomeSectionConfig {
  const row = rows.find((item) => placements.includes(text(object(item.data).placement).toLowerCase()));
  if (!row) return {};
  const data = object(row.data);
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = rawItems.map((raw): HomeSectionItem | null => {
    const item = object(raw);
    const title = text(item.title, 120);
    if (!title) return null;
    const image = text(item.imageSrc || item.image || item.imageUrl, 1000);
    const audienceText = text(item.audience).toLowerCase();
    return {
      title,
      description: text(item.description, 350) || undefined,
      meta: text(item.meta, 80) || undefined,
      label: text(item.label, 80) || undefined,
      helper: text(item.helper, 240) || undefined,
      cta: text(item.cta || item.ctaLabel, 80) || undefined,
      href: safeInternalHref(item.href || item.link) || undefined,
      imageSrc: isTrustedPersistedMediaUrl(image) ? image : undefined,
      imageAlt: text(item.imageAlt || item.alt, 180) || undefined,
      audience: audienceText === "maker" || audienceText === "user" ? audienceText : undefined,
    };
  }).filter((item): item is HomeSectionItem => item !== null).slice(0, 12);
  return {
    title: text(data.title, 140) || undefined,
    description: text(data.description || data.subtitle, 600) || undefined,
    visible: data.visible === false || data.enabled === false ? false : true,
    items: items.length ? items : undefined,
  };
}

function promotionValueLabel(data: Record<string, unknown>) {
  const value = number(data.value);
  if (!value) return undefined;
  const type = text(data.promotionType).toLowerCase();
  return type === "percent" || type === "percentage"
    ? `${value.toLocaleString("fa-IR")}٪`
    : `${value.toLocaleString("fa-IR")} تومان`;
}

async function countPublicNeeds(): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS "total"
    FROM "needs" AS n
    WHERE n."status" IN ('approved', 'published')
      AND (n."metadata" ->> 'allowPublic') IS DISTINCT FROM 'false'
  `);
  return Number(rows[0]?.total ?? 0);
}

async function countPublicInteractions(): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS "total"
    FROM "entity_interactions" AS interaction
    WHERE (
      interaction."entityType" = 'product'
      AND EXISTS (
        SELECT 1 FROM "products" AS product
        WHERE product."status" IN ('approved', 'published')
          AND (
            (interaction."productId" IS NOT NULL AND product."id" = interaction."productId")
            OR (interaction."productId" IS NULL AND product."slug" = interaction."slug")
          )
      )
    ) OR (
      interaction."entityType" = 'need'
      AND EXISTS (
        SELECT 1 FROM "needs" AS n
        WHERE n."slug" = interaction."slug"
          AND n."status" IN ('approved', 'published')
          AND (n."metadata" ->> 'allowPublic') IS DISTINCT FROM 'false'
      )
    ) OR (
      interaction."entityType" = 'campaign'
      AND EXISTS (
        SELECT 1 FROM "campaigns" AS campaign
        WHERE campaign."slug" = interaction."slug"
          AND campaign."status" IN ('approved', 'published')
      )
    )
  `);
  return Number(rows[0]?.total ?? 0);
}

async function loadHomeLandingConfig(): Promise<HomeLandingConfig> {
  try {
    const [bannerRows, todayRows, promotionRows, users, products, needs, campaigns, interactions] = await Promise.all([
      prisma.adminRecord.findMany({
        where: { entity: "banners", status: { in: ["active", "approved", "published", "scheduled"] } },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.adminRecord.findMany({
        where: { entity: "todayItems", status: { in: ["active", "approved", "published", "scheduled"] } },
        orderBy: { updatedAt: "desc" },
        take: 30,
      }),
      prisma.adminRecord.findMany({
        where: { entity: "promotions", status: { in: ["active", "approved", "published"] } },
        orderBy: { updatedAt: "desc" },
        take: 12,
      }),
      prisma.user.count({ where: { status: "active" } }),
      dbCountProducts(),
      countPublicNeeds(),
      prisma.campaign.count({
        where: {
          status: { in: ["approved", "published"] },
          lifecycleStatus: "active",
          OR: [{ endAt: null }, { endAt: { gt: new Date() } }],
        },
      }),
      countPublicInteractions(),
    ]);

    const activeBannerRows = bannerRows.filter((row) => isCmsRowCurrentlyVisible(row));
    const activeTodayRows = todayRows.filter((row) => isCmsRowCurrentlyVisible(row));
    const activePromotionRows = promotionRows.filter((row) => isCmsRowCurrentlyVisible(row));
    const todayData = activeTodayRows.map((row) => ({ row, data: object(row.data) }));
    const productIds = todayData.filter(({ data }) => text(data.entityType).toLowerCase() === "product").map(({ data }) => text(data.entityId)).filter(Boolean);
    const needIds = todayData.filter(({ data }) => ["need", "idea"].includes(text(data.entityType).toLowerCase())).map(({ data }) => text(data.entityId)).filter(Boolean);
    const campaignIds = todayData.filter(({ data }) => ["campaign", "hamrahi"].includes(text(data.entityType).toLowerCase())).map(({ data }) => text(data.entityId)).filter(Boolean);
    const [todayProducts, todayNeeds, todayCampaigns] = await Promise.all([
      productIds.length ? prisma.product.findMany({ where: { status: { in: ["approved", "published"] }, OR: [{ id: { in: productIds } }, { slug: { in: productIds } }] }, select: { id: true, slug: true, title: true } }) : [],
      needIds.length ? prisma.need.findMany({ where: { status: { in: ["approved", "published"] }, OR: [{ id: { in: needIds } }, { slug: { in: needIds } }] }, select: { id: true, slug: true, title: true } }) : [],
      campaignIds.length ? prisma.campaign.findMany({ where: { status: { in: ["approved", "published"] }, OR: [{ id: { in: campaignIds } }, { slug: { in: campaignIds } }] }, select: { id: true, slug: true, title: true } }) : [],
    ]);
    const references = new Map<string, { href: string; title: string }>();
    todayProducts.forEach((item) => { references.set(item.id, { href: `/products/${encodeURIComponent(item.slug)}`, title: item.title }); references.set(item.slug, { href: `/products/${encodeURIComponent(item.slug)}`, title: item.title }); });
    todayNeeds.forEach((item) => { references.set(item.id, { href: `/needs/${encodeURIComponent(item.slug)}`, title: item.title }); references.set(item.slug, { href: `/needs/${encodeURIComponent(item.slug)}`, title: item.title }); });
    todayCampaigns.forEach((item) => { references.set(item.id, { href: `/hamrahi/${encodeURIComponent(item.slug)}`, title: item.title }); references.set(item.slug, { href: `/hamrahi/${encodeURIComponent(item.slug)}`, title: item.title }); });

    const todayItems = todayData
      .filter(({ data }) => references.has(text(data.entityId)) || Boolean(safeInternalHref(data.href || data.link)))
      .map(({ row, data }) => {
        const reference = references.get(text(data.entityId));
        return {
          id: row.recordId,
          title: reference?.title || text(data.title, 160) || "منتخب امروز",
          label: text(data.label, 80) || "منتخب امروز",
          href: reference?.href || safeInternalHref(data.href || data.link) || "/products",
          displayOrder: number(data.displayOrder, 999),
        };
      })
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .slice(0, 8);

    const promotions = activePromotionRows
      .map((row) => {
        const data = object(row.data);
        return {
          id: row.recordId,
          title: text(data.title, 160) || "پیشنهاد ویژه رواج",
          description: text(data.description || data.reason, 350) || "جزئیات این پیشنهاد را در رواج ببین.",
          code: text(data.code, 60) || undefined,
          valueLabel: promotionValueLabel(data),
          href: safeInternalHref(data.href || data.link) || "/hamrahi",
        };
      })
      .slice(0, 4);

    return {
      hero: heroFromRows(activeBannerRows),
      sections: {
        categories: sectionFromRows(activeBannerRows, ["categories", "category", "home-categories"]),
        howItWorks: sectionFromRows(activeBannerRows, ["how-it-works", "how", "home-how"]),
        promoCards: sectionFromRows(activeBannerRows, ["promo-cards", "participation", "home-promos"]),
        community: sectionFromRows(activeBannerRows, ["community", "home-community"]),
      },
      todayItems,
      promotions,
      communityStats: [
        { label: "عضو فعال", value: users },
        { label: "محصول منتشرشده", value: products },
        { label: "نیاز عمومی", value: needs },
        { label: "همراهی فعال", value: campaigns },
        { label: "تعامل ثبت‌شده", value: interactions },
      ],
    };
  } catch (error) {
    console.error("Homepage CMS load failed", error);
    return {
      hero: null,
      sections: { categories: {}, howItWorks: {}, promoCards: {}, community: {} },
      todayItems: [],
      promotions: [],
      communityStats: [],
    };
  }
}

export const getHomeLandingConfig = unstable_cache(
  loadHomeLandingConfig,
  ["home-landing-config-v4"],
  { revalidate: 120, tags: ["homepage-cms"] },
);

async function loadHomeHeroConfig(): Promise<HomeHeroConfig | null> {
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: "banners", status: { in: ["active", "approved", "published", "scheduled"] } },
      orderBy: { updatedAt: "desc" },
      select: { status: true, data: true },
      take: 100,
    });
    return heroFromRows(rows.filter((row) => isCmsRowCurrentlyVisible(row)));
  } catch (error) {
    console.error("Homepage hero CMS load failed", error);
    return null;
  }
}

export const getHomeHeroConfig = unstable_cache(
  loadHomeHeroConfig,
  ["home-hero-config-v1"],
  { revalidate: 120, tags: ["homepage-cms"] },
);
