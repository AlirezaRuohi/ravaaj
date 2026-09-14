import { NextResponse } from "next/server";
import {
  CONTENT_CATEGORY_SCOPES,
  filterCategoriesForScope,
  listContentCategories,
  type ContentCategoryScope,
} from "@/lib/data/content-categories";

export const revalidate = 300;

function parseScope(value: string | null): ContentCategoryScope | null {
  if (!value) return null;
  return CONTENT_CATEGORY_SCOPES.includes(value as ContentCategoryScope)
    ? value as ContentCategoryScope
    : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedScope = url.searchParams.get("scope");
  const scope = parseScope(requestedScope);
  if (requestedScope && !scope) {
    return NextResponse.json(
      { error: "نوع محتوای دسته‌بندی معتبر نیست." },
      { status: 400, headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } },
    );
  }

  const categories = await listContentCategories();
  const data = filterCategoriesForScope(categories, scope).map(({ updatedBy: _updatedBy, ...category }) => category);
  return NextResponse.json(
    { data, scope: scope ?? "all" },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
  );
}
