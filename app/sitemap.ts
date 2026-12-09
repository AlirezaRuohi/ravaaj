import type { MetadataRoute } from "next";
import { PublicProfileVisibility, ReviewStatus } from "@prisma/client";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { listPublishedBlogArticles } from "@/lib/blog/article-store";
import { prisma } from "@/lib/db/prisma";
import { INDEXABLE_DIGITAL_PRODUCT_FILTER } from "@/lib/seo/digital-products";
import { publicProductIndexingDecision, metadataSeoNoIndex } from "@/lib/seo/product-content-quality";
import { getPublicSiteUrl } from "@/lib/site-url";
import { isTestCampaignSlug } from "@/lib/seo/indexing-policy";
import { listQualifiedProductCategoryHubs } from "@/lib/seo/product-category-data";
import { getEcosystemReport } from "@/lib/seo/ecosystem-report-data";
import { REPORT_PATH } from "@/lib/seo/ecosystem-report";

const SITE_URL = getPublicSiteUrl();

const PUBLIC_REVIEW_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const MAX_DYNAMIC_URLS_PER_KIND = 5_000;

// The sitemap must be read at request time: a failed build-time DB connection
// must never publish stale article URLs or prevent Next.js from building.
export const dynamic = "force-dynamic";

function staticEntries(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/needs`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/hamrahi`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/categories`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/weekly-discovery`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/ranking`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/launch`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/guide`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/guide/discover-iranian-digital-tools`, changeFrequency: "monthly", priority: 0.75 },
    ...["signup", "needs", "products", "hamrahi", "campaign-management", "messages", "support-products", "payments"].map((slug) => ({
      url: `${SITE_URL}/guide/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.65,
    })),
    { url: `${SITE_URL}/guide/ranking-score`, changeFrequency: "monthly", priority: 0.75 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.5 },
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
  // A DB outage must not republish retired code-only article URLs.
  const blogArticles = await listPublishedBlogArticles().catch((error) => {
    console.error("[sitemap] editorial articles unavailable", error);
    return [];
  });
  const blogEntries: MetadataRoute.Sitemap = blogArticles.map((article) => ({
    url: encodedPath("/blog/", article.slug),
    lastModified: new Date(article.updatedAt || article.publishedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  try {
    const [productsResult, needsResult, campaignsResult, peopleResult, makersResult] = await Promise.allSettled([
      prisma.product.findMany({
        where: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, AND: [INDEXABLE_DIGITAL_PRODUCT_FILTER] },
        select: { slug: true, title: true, tagline: true, description: true, kind: true, category: true, metadata: true, publishedAt: true, createdAt: true, updatedAt: true },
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

    if (productsResult.status === "rejected") console.error("[sitemap] products failed", productsResult.reason);
    if (needsResult.status === "rejected") console.error("[sitemap] needs failed", needsResult.reason);
    if (campaignsResult.status === "rejected") console.error("[sitemap] campaigns failed", campaignsResult.reason);
    if (peopleResult.status === "rejected") console.error("[sitemap] people failed", peopleResult.reason);
    if (makersResult.status === "rejected") console.error("[sitemap] makers failed", makersResult.reason);

    const products = productsResult.status === "fulfilled" ? productsResult.value : [];
    const needs = needsResult.status === "fulfilled" ? needsResult.value : [];
    const campaigns = campaignsResult.status === "fulfilled" ? campaignsResult.value : [];
    const people = peopleResult.status === "fulfilled" ? peopleResult.value : [];
    const makers = makersResult.status === "fulfilled" ? makersResult.value : [];
    const [qualifiedCategoryHubs, ecosystemReport] = await Promise.all([listQualifiedProductCategoryHubs(), getEcosystemReport()]);

    return [
      ...base,
      ...blogEntries,
      ...(ecosystemReport && ecosystemReport.products > 0 ? [{ url: `${SITE_URL}${REPORT_PATH}`, changeFrequency: "weekly" as const, priority: 0.65 }] : []),
      ...qualifiedCategoryHubs.map(({ hub, products: categoryProducts }) => ({
        url: `${SITE_URL}${hub.href}`,
        lastModified: categoryProducts.reduce((latest, product) => product.updatedAt > latest ? product.updatedAt : latest, categoryProducts[0].updatedAt),
        changeFrequency: "weekly" as const,
        priority: 0.65,
      })),
      ...products.filter((item) => publicProductIndexingDecision({
        title: item.title,
        kind: item.kind,
        category: item.category,
        tagline: item.tagline,
        description: item.description,
        seoNoIndex: metadataSeoNoIndex(item.metadata),
      }).indexable).map((item) => ({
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
      ...campaigns.filter((item) => !isTestCampaignSlug(item.slug)).map((item) => ({
        url: encodedPath("/hamrahi/", item.slug),
        lastModified: item.publishedAt ?? item.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...makers.map((item) => ({
        url: encodedPath("/creators/", item.slug),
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
