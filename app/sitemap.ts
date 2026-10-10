import type { MetadataRoute } from "next";
import { detailIds } from "@/app/services/[service]/service-data";
import { PublicProfileVisibility, ReviewStatus } from "@prisma/client";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { listPublishedBlogArticles } from "@/lib/blog/article-store";
import { prisma } from "@/lib/db/prisma";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir"
).replace(/\/$/, "");

const PUBLIC_REVIEW_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const MAX_DYNAMIC_URLS_PER_KIND = 5_000;

export const revalidate = 3600;

function staticEntries(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/needs`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/hamrahi`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/categories`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/weekly-discovery`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/launch`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/guide`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/guide/ranking-score`, changeFrequency: "monthly", priority: 0.75 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/services`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/services/development`, changeFrequency: "monthly", priority: 0.8 },
    ...detailIds.map((service) => ({ url: `${SITE_URL}/services/${service}`, changeFrequency: "monthly" as const, priority: 0.78 })),
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/status`, changeFrequency: "hourly", priority: 0.5 },
    { url: `${SITE_URL}/terms`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];
}

function encodedPath(prefix: string, slug: string) {
  return `${SITE_URL}${prefix}${encodeURIComponent(slug)}`;
}

function metadataAllowsPublic(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return true;
  const flag = (value as Record<string, unknown>).allowPublic;
  return flag !== false && flag !== "false";
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = staticEntries();
  const blogArticles = await listPublishedBlogArticles();
  const blogEntries: MetadataRoute.Sitemap = blogArticles.map((article) => ({
    url: encodedPath("/blog/", article.slug),
    lastModified: new Date(article.updatedAt || article.publishedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  try {
    const [products, needs, campaigns, people, makers] = await Promise.all([
      prisma.product.findMany({
        where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } },
        select: { slug: true, publishedAt: true, createdAt: true, updatedAt: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: MAX_DYNAMIC_URLS_PER_KIND,
      }),
      prisma.need.findMany({
        where: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, contentKind: "need" },
        select: { slug: true, publishedAt: true, createdAt: true, metadata: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: MAX_DYNAMIC_URLS_PER_KIND,
      }),
      prisma.campaign.findMany({
        where: {
          status: { in: [...PUBLIC_REVIEW_STATUSES] },
          lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
        },
        select: { slug: true, publishedAt: true, createdAt: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: MAX_DYNAMIC_URLS_PER_KIND,
      }),
      prisma.user.findMany({
        where: {
          status: "active",
          mergedIntoUserId: null,
          username: { not: null },
          publicProfile: { is: { visibility: PublicProfileVisibility.public } },
        },
        select: { username: true, publicProfile: { select: { updatedAt: true } } },
        orderBy: { publicProfile: { updatedAt: "desc" } },
        take: MAX_DYNAMIC_URLS_PER_KIND,
      }),
      prisma.workspace.findMany({
        where: {
          status: "active",
          publicProfile: { is: { visibility: PublicProfileVisibility.public } },
          OR: [
            { type: "organization" },
            { creatorProfile: { isNot: null } },
            { products: { some: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } } },
            { needs: { some: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, contentKind: "need" } } },
            {
              campaigns: {
                some: {
                  status: { in: [...PUBLIC_REVIEW_STATUSES] },
                  lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
                },
              },
            },
          ],
        },
        select: { slug: true, publicProfile: { select: { updatedAt: true } } },
        orderBy: { publicProfile: { updatedAt: "desc" } },
        take: MAX_DYNAMIC_URLS_PER_KIND,
      }),
    ]);

    return [
      ...base,
      ...blogEntries,
      ...products.map((item) => ({
        url: encodedPath("/products/", item.slug),
        lastModified: item.updatedAt ?? item.publishedAt ?? item.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...needs.filter((item) => metadataAllowsPublic(item.metadata)).map((item) => ({
        url: encodedPath("/needs/", item.slug),
        lastModified: item.publishedAt ?? item.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...campaigns.map((item) => ({
        url: encodedPath("/hamrahi/", item.slug),
        lastModified: item.publishedAt ?? item.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...makers.map((item) => ({
        url: encodedPath("/makers/", item.slug),
        lastModified: item.publicProfile?.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...people.flatMap((item) => item.username ? [{
        url: encodedPath("/people/", item.username),
        lastModified: item.publicProfile?.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      }] : []),
    ];
  } catch (error) {
    console.error("[sitemap] dynamic URL discovery failed", error);
    return [...base, ...blogEntries];
  }
}
