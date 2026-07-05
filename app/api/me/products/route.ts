import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { normalizeProductBadges, resolveProductCover, resolveProductIcon, textValue, type PublicProductMetadata } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ products: [], loggedIn: false });

  const rows = await prisma.product.findMany({
    where: { creatorId: userId },
    orderBy: { createdAt: "desc" },
  });

  const ids = rows.map((r) => r.id);
  const slugs = rows.map((r) => r.slug);

  // آمار واقعیِ مدیریتی: تعداد گفت‌وگوها + حمایت/دنبال‌کننده‌های واقعی
  const [discCounts, interCounts] = await Promise.all([
    ids.length
      ? prisma.discussion.groupBy({ by: ["productId"], where: { productId: { in: ids } }, _count: { _all: true } })
      : Promise.resolve([] as Array<{ productId: string | null; _count: { _all: number } }>),
    slugs.length
      ? prisma.entityInteraction.groupBy({ by: ["slug", "type"], where: { entityType: "product", slug: { in: slugs } }, _count: { _all: true } })
      : Promise.resolve([] as Array<{ slug: string; type: string; _count: { _all: number } }>),
  ]);

  const discMap = new Map(discCounts.map((d) => [d.productId, d._count._all]));
  const supMap = new Map<string, number>();
  const folMap = new Map<string, number>();
  for (const i of interCounts) {
    if (i.type === "support") supMap.set(i.slug, i._count._all);
    if (i.type === "follow") folMap.set(i.slug, i._count._all);
  }

  return NextResponse.json({
    loggedIn: true,
    products: rows.map((p) => {
      const meta = (p.metadata ?? {}) as PublicProductMetadata & { platform?: string; language?: string; accessModel?: string; videoUrl?: string; badges?: unknown; relatedProducts?: unknown; updates?: unknown; features?: unknown; suitableFor?: unknown; problem?: unknown; solution?: unknown; competitiveAdvantage?: unknown; faq?: unknown; relatedLinks?: unknown; notes?: unknown };
      const gallery = Array.isArray(p.gallery) ? p.gallery : Array.isArray(meta.gallery) ? meta.gallery : [];
      return {
        slug: p.slug,
        title: p.title,
        tagline: p.tagline,
        shortDescription: textValue(meta.shortDescription ?? meta.heroDescription ?? meta.summary),
        description: p.description,
        category: p.category,
        status: p.status,
        viewCount: p.viewCount,
        reactionCount: p.reactionCount,
        saveCount: p.saveCount,
        discussionCount: discMap.get(p.id) ?? 0,
        supportCount: supMap.get(p.slug) ?? 0,
        followerCount: folMap.get(p.slug) ?? p.followCount,
        cover: resolveProductCover(p.coverImage, p.gallery, meta),
        icon: resolveProductIcon(meta),
        website: p.website ?? "",
        platform: meta.platform ?? "",
        language: meta.language ?? "",
        accessModel: meta.accessModel ?? "",
        price: p.priceLabel ?? "",
        priceNote: p.priceNote ?? "",
        problem: typeof meta.problem === "string" ? meta.problem : "",
        solution: typeof meta.solution === "string" ? meta.solution : "",
        competitiveAdvantage: typeof meta.competitiveAdvantage === "string" ? meta.competitiveAdvantage : "",
        features: Array.isArray(meta.features) ? meta.features.filter((x) => typeof x === "string") : [],
        suitableFor: Array.isArray(meta.suitableFor) ? meta.suitableFor.filter((x) => typeof x === "string") : [],
        faq: Array.isArray(meta.faq) ? meta.faq : [],
        relatedLinks: typeof meta.relatedLinks === "string" ? meta.relatedLinks : "",
        notes: typeof meta.notes === "string" ? meta.notes : "",
        videoUrl: p.videoUrl ?? (typeof meta.videoUrl === "string" ? meta.videoUrl : ""),
        gallery,
        badges: normalizeProductBadges(meta.badges, p.tags),
        updates: Array.isArray(meta.updates) ? meta.updates : [],
        relatedProducts: Array.isArray(meta.relatedProducts) ? meta.relatedProducts.map((x) => typeof x === "string" ? x : (x && typeof x === "object" ? String((x as { slug?: unknown; title?: unknown; name?: unknown }).slug ?? (x as { title?: unknown }).title ?? (x as { name?: unknown }).name ?? "") : "")).filter(Boolean) : [],
        createdAt: p.createdAt.toISOString(),
      };
    }),
  });
}
