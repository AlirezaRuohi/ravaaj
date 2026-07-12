import type { MetadataRoute } from "next";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "", changeFrequency: "daily", priority: 1 },
    { path: "/products", changeFrequency: "daily", priority: 0.9 },
    { path: "/needs", changeFrequency: "daily", priority: 0.9 },
    { path: "/hamrahi", changeFrequency: "daily", priority: 0.9 },
    { path: "/weekly-discovery", changeFrequency: "weekly", priority: 0.8 },
    { path: "/guide", changeFrequency: "weekly", priority: 0.7 },
    { path: "/faq", changeFrequency: "monthly", priority: 0.6 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.4 },
    { path: "/terms", changeFrequency: "monthly", priority: 0.3 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.3 },
  ];

  const staticEntries: MetadataRoute.Sitemap = routes.map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  }));

  try {
    const publicStatuses = [ReviewStatus.approved, ReviewStatus.published];
    const [products, needs, campaigns] = await Promise.all([
      prisma.product.findMany({ where: { status: { in: publicStatuses } }, select: { slug: true, updatedAt: true } }),
      prisma.need.findMany({ where: { status: { in: publicStatuses } }, select: { slug: true, updatedAt: true } }),
      prisma.campaign.findMany({ where: { status: { in: publicStatuses } }, select: { slug: true, updatedAt: true } }),
    ]);
    return [
      ...staticEntries,
      ...products.map((item) => ({ url: `${SITE_URL}/products/${encodeURIComponent(item.slug)}`, lastModified: item.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
      ...needs.map((item) => ({ url: `${SITE_URL}/needs/${encodeURIComponent(item.slug)}`, lastModified: item.updatedAt, changeFrequency: "weekly" as const, priority: 0.75 })),
      ...campaigns.map((item) => ({ url: `${SITE_URL}/hamrahi/${encodeURIComponent(item.slug)}`, lastModified: item.updatedAt, changeFrequency: "daily" as const, priority: 0.8 })),
    ];
  } catch {
    // در قطعی موقت دیتابیس، Sitemap پایه همچنان در دسترس می‌ماند.
    return staticEntries;
  }
}
