import { ReviewStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { dbCountProducts, dbListProducts } from "@/lib/data/products";
import { prisma } from "@/lib/db/prisma";
import { resolveProductCategoryQuery } from "@/lib/product-categories";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
} as const;

type ExplorerKind = "products" | "needs" | "hamrahi";
type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function boundedInt(value: string | null, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function publicNeed(meta: unknown) {
  return asRecord(meta).allowPublic !== false;
}

function needCover(meta: unknown) {
  const record = asRecord(meta);
  return text(record.coverImage) || text(record.cover) || text(record.image) || null;
}

function needSummary(meta: unknown, description: string) {
  const record = asRecord(meta);
  return text(record.summary) || text(record.subtitle) || description;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") as ExplorerKind | null;
  const category = url.searchParams.get("category")?.trim() ?? "";
  const page = boundedInt(url.searchParams.get("page"), 1, 1, 200);
  const limit = boundedInt(url.searchParams.get("limit"), 8, 1, 12);

  if (!kind || !["products", "needs", "hamrahi"].includes(kind) || !category) {
    return NextResponse.json(
      { message: "نوع محتوا و دسته‌بندی معتبر لازم است.", items: [], hasMore: false },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  try {
    if (kind === "products") {
      const resolvedCategory = resolveProductCategoryQuery(category) ?? category;
      const [rows, total] = await Promise.all([
        dbListProducts({
          page,
          pageSize: limit,
          category: resolvedCategory,
          sort: "newest",
        }),
        dbCountProducts({ category: resolvedCategory }),
      ]);

      const items = rows.map((product) => ({
        kind: "products" as const,
        slug: product.slug,
        href: `/products/${encodeURIComponent(product.slug)}`,
        title: product.name,
        summary: product.tagline || product.shortDescription || product.description,
        category: product.category || resolvedCategory,
        image: product.icon || product.cover || null,
        badge: product.status || "محصول",
        stats: [
          { label: "حمایت", value: product.supportCount },
          { label: "گفت‌وگو", value: product.discussionCount },
        ],
      }));

      return NextResponse.json(
        { items, hasMore: page * limit < total, total },
        { headers: CACHE_HEADERS },
      );
    }

    if (kind === "needs") {
      const offset = (page - 1) * limit;
      const candidates = await prisma.need.findMany({
        where: {
          status: { in: PUBLIC_REVIEW_STATUSES },
          category,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: offset,
        take: limit + 4,
        select: {
          slug: true,
          title: true,
          description: true,
          category: true,
          wantsCount: true,
          testersCount: true,
          metadata: true,
        },
      });

      const visible = candidates.filter((need) => publicNeed(need.metadata));
      const rows = visible.slice(0, limit);
      const items = rows.map((need) => ({
        kind: "needs" as const,
        slug: need.slug,
        href: `/needs/${encodeURIComponent(need.slug)}`,
        title: need.title,
        summary: needSummary(need.metadata, need.description),
        category: need.category || category,
        image: needCover(need.metadata),
        badge: "نیاز واقعی",
        stats: [
          { label: "می‌خواهم", value: need.wantsCount },
          { label: "آماده تست", value: need.testersCount },
        ],
      }));

      return NextResponse.json(
        { items, hasMore: visible.length > limit },
        { headers: CACHE_HEADERS },
      );
    }

    const result = await dbListHamrahiPage({
      page,
      limit,
      category,
      sort: "newest",
    });

    const items = result.items.map((item) => ({
      kind: "hamrahi" as const,
      slug: item.slug,
      href: `/hamrahi/${encodeURIComponent(item.slug)}`,
      title: item.title,
      summary: item.subtitle || item.description,
      category: item.category || category,
      image: item.image || null,
      badge: item.stage || "همراهی",
      progress:
        Number.isFinite(item.goal) && item.goal > 0
          ? Math.max(0, Math.min(100, Math.round((item.collected / item.goal) * 100)))
          : null,
      stats: [
        { label: "همراه", value: item.companions },
        { label: "روز باقی‌مانده", value: item.daysLeft },
      ],
    }));

    return NextResponse.json(
      { items, hasMore: page < result.pages, total: result.total },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    console.error("[categories:explore] failed", { kind, category, page, error });
    return NextResponse.json(
      {
        message: "دریافت اطلاعات این دسته فعلاً ممکن نیست. دوباره تلاش کن.",
        items: [],
        hasMore: false,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
