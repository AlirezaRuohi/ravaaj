"use client";

import { ProductCard, apiToProduct, type ApiProduct } from "@/app/products/ProductListClient";

/** Render the same discovery cards as /products, with category attribution. */
export function CategoryProductGrid({ products, categorySlug }: {
  products: ApiProduct[];
  categorySlug: string;
}) {
  return (
    <div className="mt-5 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
      {products.map((product, index) => (
        <ProductCard
          key={product.slug}
          product={apiToProduct(product, index)}
          placement="category"
          placementId={`category-${categorySlug}`}
        />
      ))}
    </div>
  );
}
