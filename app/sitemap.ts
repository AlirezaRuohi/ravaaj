import type { MetadataRoute } from "next";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir"
).replace(/\/$/, "");

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    {
      path: "",
      changeFrequency: "daily",
      priority: 1,
    },
    {
      path: "/products",
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      path: "/needs",
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      path: "/hamrahi",
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      path: "/guide",
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      path: "/faq",
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      path: "/contact",
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      path: "/terms",
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      path: "/privacy",
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ] as const;

  const staticEntries: MetadataRoute.Sitemap = routes.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const { prisma } = await import("@/lib/db/prisma");
    const { ReviewStatus } = await import("@prisma/client");

    const publicStatuses = [
      ReviewStatus.approved,
      ReviewStatus.published,
    ];

    const [needs, campaigns] = await Promise.all([
      prisma.need.findMany({
        where: {
          status: {
            in: publicStatuses,
          },
        },
        select: {
          slug: true,
          updatedAt: true,
        },
      }),

      prisma.campaign.findMany({
        where: {
          status: {
            in: publicStatuses,
          },
        },
        select: {
          slug: true,
          updatedAt: true,
        },
      }),
    ]);

    return [
      ...staticEntries,

      ...needs.map((item) => ({
        url: `${SITE_URL}/needs/${encodeURIComponent(item.slug)}`,
        lastModified: item.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),

      ...campaigns.map((item) => ({
        url: `${SITE_URL}/hamrahi/${encodeURIComponent(item.slug)}`,
        lastModified: item.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ];
  } catch {
    return staticEntries;
  }
}
