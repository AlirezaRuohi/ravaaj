import { NextResponse } from "next/server";
import { readContentCategories } from "@/lib/data/content-categories";
import { productCategories } from "@/lib/product-categories";
import type { ManagedContentCategory } from "@/lib/content-category-registry";

export const dynamic = "force-dynamic";

const audienceScopes = {
  PRODUCTS: "products",
  NEEDS: "needs",
  CAMPAIGNS: "hamrahi",
} as const;

export async function GET() {
  const categories = await readContentCategories({ includeInactive: false });

  const mapped: ManagedContentCategory[] = categories.map((category) => {
    const productMatch = productCategories.find((item) =>
      item.title === category.title ||
      item.slug === category.slug ||
      category.aliases.includes(item.title) ||
      category.aliases.includes(item.slug),
    );

    return {
      id: category.id,
      title: category.title,
      description: category.description,
      image: productMatch?.image ?? null,
      scopes: category.audiences.map((audience) => audienceScopes[audience]),
      active: category.status === "ACTIVE",
      sortOrder: category.sortOrder,
    };
  });

  return NextResponse.json(
    { categories: mapped },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
