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
const COUNTS_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
} as const;
const PRODUCTION_ORIGIN = "https://rawag.ir";

type ExplorerKind = "products" | "needs" | "hamrahi";
type JsonRecord = Record<string, unknown>;

type ExplorerItem = {
  kind: ExplorerKind;
  slug: string;
  href: string;
  title: string;
  summary: string;
  category: string;
  image: string | null;
  badge: string;
  progress?: number | null;
  stats: Array<{ label: string; value: number }>;
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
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

function contentCategoryVariants(category: string) {
  if (category === "وب‌سایت و SaaS") return [category, "وب‌سایت", "SaaS"];
  if (category === "فروش و بازاریابی") return [category, "بازاریابی", "فروش"];
  return [category];
}

function normalizeCategories(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].slice(0, 20);
}

function shouldUseProductionFallback() {
  return process.env.VERCEL_ENV === "preview" && !process.env.DATABASE_URL;
}

async function fetchProductionJson(path: string) {
  const response = await fetch(`${PRODUCTION_ORIGIN}${path}`, {
    headers: { Accept: "application/json", "User-Agent": "rawag-category-preview/1.0" },
    next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error(`Production fallback failed with ${response.status}.`);
  return (await response.json()) as unknown;
}

function mapProductRecord(value: unknown, fallbackCategory: string): ExplorerItem | null {
  const product = asRecord(value);
  const slug = text(product.slug);
  const title = text(product.name);
  if (!slug || !title) return null;
  return {
    kind: "products",
    slug,
    href: `/products/${encodeURIComponent(slug)}`,
    title,
    summary: text(product.tagline) || text(product.shortDescription) || text(product.description),
    category: text(product.category) || fallbackCategory,
    image: text(product.icon) || text(product.cover) || null,
    badge: text(product.status) || "محصول",
    stats: [
      { label: "حمایت", value: numberValue(product.supportCount) },
      { label: "گفت‌وگو", value: numberValue(product.discussionCount) },
    ],
  };
}

function mapNeedRecord(value: unknown, fallbackCategory: string): ExplorerItem | null {
  const need = asRecord(value);
  const slug = text(need.slug);
  const title = text(need.title);
  if (!slug || !title) return null;
  return {
    kind: "needs",
    slug,
    href: `/needs/${encodeURIComponent(slug)}`,
    title,
    summary: text(need.summary) || text(need.description),
    category: text(need.category) || fallbackCategory,
    image: text(need.cover) || null,
    badge: "نیاز واقعی",
    stats: [
      { label: "می‌خواهم", value: numberValue(need.supportCount) },
      { label: "آماده تست", value: numberValue(need.readyCount) },
    ],
  };
}

function mapHamrahiRecord(value: unknown, fallbackCategory: string): ExplorerItem | null {
  const item = asRecord(value);
  const slug = text(item.slug);
  const title = text(item.title);
  if (!slug || !title) return null;
  const goal = numberValue(item.goal);
  const collected = numberValue(item.collected);
  return {
    kind: "hamrahi",
    slug,
    href: `/hamrahi/${encodeURIComponent(slug)}`,
    title,
    summary: text(item.subtitle) || text(item.description),
    category: text(item.category) || fallbackCategory,
    image: text(item.image) || null,
    badge: text(item.stage) || "همراهی",
    progress: goal > 0 ? Math.max(0, Math.min(100, Math.round((collected / goal) * 100))) : null,
    stats: [
      { label: "همراه", value: numberValue(item.companions) },
      { label: "روز باقی‌مانده", value: numberValue(item.daysLeft) },
    ],
  };
}

async function loadCountsFromProduction(kind: ExplorerKind, categories: string[]) {
  if (kind === "products") {
    const entries = await Promise.all(
      categories.map(async (category) => {
        const resolvedCategory = resolveProductCategoryQuery(category) ?? category;
        const params = new URLSearchParams({ page: "1", pageSize: "1", category: resolvedCategory, sort: "newest" });
        const payload = asRecord(await fetchProductionJson(`/api/products?${params.toString()}`));
        const pagination = asRecord(payload.pagination);
        return [category, numberValue(pagination.total)] as const;
      }),
    );
    return Object.fromEntries(entries);
  }

  if (kind === "needs") {
    const payload = asRecord(await fetchProductionJson("/api/needs"));
    const rows = Array.isArray(payload.needs) ? payload.needs : [];
    const entries = categories.map((category) => {
      const variants = new Set(contentCategoryVariants(category));
      const count = rows.filter((value) => variants.has(text(asRecord(value).category))).length;
      return [category, count] as const;
    });
    return Object.fromEntries(entries);
  }

  const entries = await Promise.all(
    categories.map(async (category) => {
      const params = new URLSearchParams({ page: "1", limit: "1", category, sort: "newest" });
      const payload = asRecord(await fetchProductionJson(`/api/hamrahi?${params.toString()}`));
      return [category, numberValue(payload.total)] as const;
    }),
  );
  return Object.fromEntries(entries);
}

async function loadCountsFromDatabase(kind: ExplorerKind, categories: string[]) {
  if (kind === "products") {
    const entries = await Promise.all(
      categories.map(async (category) => {
        const resolvedCategory = resolveProductCategoryQuery(category) ?? category;
        const count = await dbCountProducts({ category: resolvedCategory });
        return [category, count] as const;
      }),
    );
    return Object.fromEntries(entries);
  }

  if (kind === "needs") {
    const rows = await prisma.need.findMany({
      where: { status: { in: PUBLIC_REVIEW_STATUSES } },
      select: { category: true, metadata: true },
    });
    const visible = rows.filter((row) => publicNeed(row.metadata));
    const entries = categories.map((category) => {
      const variants = new Set(contentCategoryVariants(category));
      const count = visible.filter((row) => variants.has(row.category ?? "")).length;
      return [category, count] as const;
    });
    return Object.fromEntries(entries);
  }

  const entries = await Promise.all(
    categories.map(async (category) => {
      const result = await dbListHamrahiPage({ page: 1, limit: 1, category, sort: "newest" });
      return [category, result.total] as const;
    }),
  );
  return Object.fromEntries(entries);
}

async function loadFromProduction(kind: ExplorerKind, category: string, page: number, limit: number) {
  if (kind === "products") {
    const resolvedCategory = resolveProductCategoryQuery(category) ?? category;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(limit),
      category: resolvedCategory,
      sort: "newest",
    });
    const payload = asRecord(await fetchProductionJson(`/api/products?${params.toString()}`));
    const products = Array.isArray(payload.products) ? payload.products : [];
    const pagination = asRecord(payload.pagination);
    return {
      items: products.map((value) => mapProductRecord(value, resolvedCategory)).filter((value): value is ExplorerItem => Boolean(value)),
      hasMore: Boolean(pagination.hasMore),
      total: numberValue(pagination.total),
    };
  }

  if (kind === "needs") {
    const payload = asRecord(await fetchProductionJson("/api/needs"));
    const variants = new Set(contentCategoryVariants(category));
    const needs = (Array.isArray(payload.needs) ? payload.needs : [])
      .filter((value) => variants.has(text(asRecord(value).category)))
      .map((value) => mapNeedRecord(value, category))
      .filter((value): value is ExplorerItem => Boolean(value));
    const start = (page - 1) * limit;
    const rows = needs.slice(start, start + limit);
    return { items: rows, hasMore: start + limit < needs.length, total: needs.length };
  }

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    category,
    sort: "newest",
  });
  const payload = asRecord(await fetchProductionJson(`/api/hamrahi?${params.toString()}`));
  const rows = Array.isArray(payload.items) ? payload.items : [];
  const pages = Math.max(1, numberValue(payload.pages));
  return {
    items: rows.map((value) => mapHamrahiRecord(value, category)).filter((value): value is ExplorerItem => Boolean(value)),
    hasMore: page < pages,
    total: numberValue(payload.total),
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") as ExplorerKind | null;
  const mode = url.searchParams.get("mode") ?? "items";
  const requestedCategories = normalizeCategories(url.searchParams.getAll("category"));
  const category = url.searchParams.get("category")?.trim() ?? "";
  const page = boundedInt(url.searchParams.get("page"), 1, 1, 200);
  const limit = boundedInt(url.searchParams.get("limit"), 8, 1, 12);

  if (!kind || !["products", "needs", "hamrahi"].includes(kind)) {
    return NextResponse.json(
      { message: "نوع محتوای معتبر لازم است.", items: [], hasMore: false },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  if (mode === "counts") {
    if (!requestedCategories.length) {
      return NextResponse.json(
        { message: "برای شمارش، حداقل یک دسته‌بندی لازم است.", counts: {} },
        { status: 400, headers: COUNTS_CACHE_HEADERS },
      );
    }

    try {
      const counts = shouldUseProductionFallback()
        ? await loadCountsFromProduction(kind, requestedCategories)
        : await loadCountsFromDatabase(kind, requestedCategories);
      return NextResponse.json({ counts }, { headers: COUNTS_CACHE_HEADERS });
    } catch (error) {
      console.error("[categories:counts] failed", { kind, categories: requestedCategories, error });
      return NextResponse.json(
        { message: "شمارش محتوای دسته‌ها فعلاً ممکن نیست.", counts: {} },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  if (!category) {
    return NextResponse.json(
      { message: "دسته‌بندی معتبر لازم است.", items: [], hasMore: false },
      { status: 400, headers: CACHE_HEADERS },
    );
  }

  try {
    if (shouldUseProductionFallback()) {
      const fallback = await loadFromProduction(kind, category, page, limit);
      return NextResponse.json(fallback, { headers: CACHE_HEADERS });
    }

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
          category: { in: contentCategoryVariants(category) },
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
