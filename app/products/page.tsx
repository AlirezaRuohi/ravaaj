import type { Metadata } from "next";
import ProductListClient, { type ApiProduct } from "./ProductListClient";
import { dbCountProducts, dbListProducts } from "@/lib/data/products";
import { resolveProductCategoryQuery } from "@/lib/product-categories";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "محصولات | رواج",
  description: "فهرست کامل محصولات ثبت‌شده در رواج",
  referrer: "same-origin",
};

const PRODUCTS_PER_PAGE = 16;
const FEATURED_PLACEMENT_ENABLED = false;
const FEATURED_PLACEMENT_AUTO_LIMIT = 8;

async function getInitialProducts(category?: string): Promise<{
  products: ApiProduct[];
  topProducts: ApiProduct[];
  sponsoredProducts: ApiProduct[];
  total: number;
  totalPages: number;
}> {
  try {
    const options = {
      page: 1,
      pageSize: PRODUCTS_PER_PAGE,
      sort: "popular" as const,
      category,
    };
    const [products, total] = await Promise.all([
      dbListProducts(options),
      dbCountProducts(options),
    ]);
    return {
      products,
      topProducts: products.slice(0, 3),
      // تا زمان اتصال به پنل ادمین، چند محصول عمومی بعد از سه رتبه برتر به‌صورت خودکار انتخاب می‌شوند.
      sponsoredProducts: FEATURED_PLACEMENT_ENABLED
        ? products.slice(3, 3 + FEATURED_PLACEMENT_AUTO_LIMIT)
        : [],
      total,
      totalPages: Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE)),
    };
  } catch (error) {
    console.error("[products:page] initial server render failed", error);
    return { products: [], topProducts: [], sponsoredProducts: [], total: 0, totalPages: 1 };
  }
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const category = resolveProductCategoryQuery(rawCategory);
  const initial = await getInitialProducts(category);

  return (
    <ProductListClient
      initialProducts={initial.products}
      initialTopProducts={initial.topProducts}
      initialSponsoredProducts={initial.sponsoredProducts}
      initialTotal={initial.total}
      initialTotalPages={initial.totalPages}
    />
  );
}
