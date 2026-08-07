import ProductListClient, { type ApiProduct } from "./ProductListClient";
import { dbCountProducts, dbListProducts } from "@/lib/data/products";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRODUCTS_PER_PAGE = 16;
const SPONSORED_PREVIEW_ENABLED = true;
const SPONSORED_PREVIEW_LIMIT = 4;

async function getInitialProducts(): Promise<{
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
    };
    const [products, total] = await Promise.all([
      dbListProducts(options),
      dbCountProducts(options),
    ]);
    return {
      products,
      topProducts: products.slice(0, 3),
      // Preview موقت: تا قبل از اتصال به پنل ادمین، چهار محصول عمومی بعد از سه رتبه برتر
      // نمایش داده می‌شوند. با خاموش‌شدن این فلگ، کل جایگاه بدون تغییر UI غیرفعال می‌شود.
      sponsoredProducts: SPONSORED_PREVIEW_ENABLED
        ? products.slice(3, 3 + SPONSORED_PREVIEW_LIMIT)
        : [],
      total,
      totalPages: Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE)),
    };
  } catch (error) {
    console.error("[products:page] initial server render failed", error);
    return { products: [], topProducts: [], sponsoredProducts: [], total: 0, totalPages: 1 };
  }
}

export default async function ProductsPage() {
  const initial = await getInitialProducts();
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
