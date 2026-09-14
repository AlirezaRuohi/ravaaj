import { NextResponse } from "next/server";
import { listContentCategories } from "@/lib/data/content-categories";
import type { ManagedContentCategory } from "@/lib/content-category-registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await listContentCategories();

  const mapped: ManagedContentCategory[] = categories.map((category) => ({
    id: category.id,
    title: category.title,
    description: category.description,
    image: category.image || null,
    scopes: [
      ...(category.scopes.includes("product") ? ["products" as const] : []),
      ...(category.scopes.includes("need") || category.scopes.includes("idea") ? ["needs" as const] : []),
      ...(category.scopes.includes("campaign") ? ["hamrahi" as const] : []),
    ],
    active: category.isActive,
    sortOrder: category.sortOrder,
  }));

  return NextResponse.json(
    { categories: mapped },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
