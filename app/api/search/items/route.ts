import { NextResponse } from "next/server";
import { dbListPublicSearchPage } from "@/lib/data/public-search";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { cleanPublicSearchParams, parsePublicSearchPagination } from "@/lib/search/query-params";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limit = await consumeRateLimit({
    namespace: "public-search-page",
    identifier: getClientIp(request),
    limit: 120,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const url = new URL(request.url);
  const { page, pageSize } = parsePublicSearchPagination(url.searchParams);
  const searchOptions = cleanPublicSearchParams(url.searchParams);
  const result = await dbListPublicSearchPage({
    ...searchOptions,
    page,
    pageSize,
  });
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" },
  });
}
