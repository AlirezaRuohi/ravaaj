import { prisma } from "@/lib/db/prisma";

export type HomeHeroConfig = {
  badge?: string;
  title?: string;
  description?: string;
  visualSrc?: string;
  primaryCtaLabel?: string;
  discoverHref?: string;
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function safeInternalHref(value: unknown) {
  const href = text(value, 300);
  return href.startsWith("/") && !href.startsWith("//") ? href : "";
}

export async function getHomeHeroConfig(): Promise<HomeHeroConfig | null> {
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: "banners", status: { in: ["active", "approved", "published"] } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });
    const row = rows.find((item) => {
      const data = object(item.data);
      return ["landing", "home", "homepage", "hero"].includes(text(data.placement).toLowerCase());
    });
    if (!row) return null;
    const data = object(row.data);
    return {
      badge: text(data.badge || data.label, 100) || undefined,
      title: text(data.title, 160) || undefined,
      description: text(data.description || data.subtitle, 700) || undefined,
      visualSrc: safeInternalHref(data.image || data.imageUrl || data.visualSrc) || undefined,
      primaryCtaLabel: text(data.cta || data.ctaLabel, 80) || undefined,
      discoverHref: safeInternalHref(data.link || data.href || data.ctaHref) || undefined,
    };
  } catch {
    return null;
  }
}
