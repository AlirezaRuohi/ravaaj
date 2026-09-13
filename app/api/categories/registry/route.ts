import { NextResponse } from "next/server";
import { readManagedContentCategories } from "@/lib/data/content-category-registry";
import { CATEGORY_SCOPES, type CategoryScope } from "@/lib/content-category-registry";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const scope = new URL(request.url).searchParams.get("scope")?.trim() as CategoryScope | undefined;
  if (scope && !CATEGORY_SCOPES.includes(scope)) {
    return NextResponse.json({ message: "نوع محتوا معتبر نیست." }, { status: 400 });
  }

  const categories = await readManagedContentCategories();
  const filtered = scope ? categories.filter((category) => category.scopes.includes(scope)) : categories;
  return NextResponse.json(
    { categories: filtered },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
