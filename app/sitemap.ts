import type { MetadataRoute } from "next";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    { url: SITE_URL, priority: 1, changeFrequency: "daily" },
    { url: `${SITE_URL}/products`, priority: 0.9, changeFrequency: "daily" },
    { url: `${SITE_URL}/needs`, priority: 0.9, changeFrequency: "daily" },
    { url: `${SITE_URL}/hamrahi`, priority: 0.8, changeFrequency: "daily" },
    { url: `${SITE_URL}/guide`, priority: 0.7, changeFrequency: "weekly" },
  ];

  try {
    const statuses = [ReviewStatus.approved, ReviewStatus.published];

    const [products, needs, campaigns] = await Promise.all([
      prisma.product.findMany({ where: { status: { in: statuses } }, select: { slug: true, updatedAt: true } }),
      prisma.need.findMany({ where: { status: { in: statuses } }, select: { slug: true, updatedAt: true } }),
      prisma.campaign.findMany({ where: { status: { in: statuses } }, select: { slug: true, updatedAt: true } }),
    ]);

    return [
      ...staticEntries,
      ...products.map((x) => ({ url: `${SITE_URL}/products/${x.slug}`, lastModified: x.updatedAt, priority: 0.8, changeFrequency: "weekly" as const })),
      ...needs.map((x) => ({ url: `${SITE_URL}/needs/${x.slug}`, lastModified: x.updatedAt, priority: 0.75, changeFrequency: "weekly" as const })),
      ...campaigns.map((x) => ({ url: `${SITE_URL}/hamrahi/${x.slug}`, lastModified: x.updatedAt, priority: 0.8, changeFrequency: "daily" as const })),
    ];
  } catch {
    return staticEntries;
  }
}
