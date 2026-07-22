import { NextResponse } from "next/server";
import { dbListPublicSearchPage } from "@/lib/data/public-search";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { MAX_PUBLIC_SEARCH_QUERY_LENGTH } from "@/lib/search/normalization";
import { normalizeSearchCategoryKey } from "@/lib/search/category-taxonomy";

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
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
  const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize") ?? 60)));
  const value = (key: string) => url.searchParams.get(key) ?? undefined;
  const result = await dbListPublicSearchPage({
    page,
    pageSize,
    q: value("q")?.slice(0, MAX_PUBLIC_SEARCH_QUERY_LENGTH),
    category: normalizeSearchCategoryKey(value("category")),
    sort: value("sort") as never,
    type: value("type") as never,
    content: value("content") as never,
    kind: value("kind") as never,
    iranian: value("iranian"),
    free: value("free"),
    trial: value("trial"),
    idea_stage: value("idea_stage") as never,
    idea_preview: value("idea_preview") as never,
    idea_testable: value("idea_testable") as never,
    idea_collaboration: value("idea_collaboration") as never,
    idea_risk: value("idea_risk") as never,
    reward_type: value("reward_type") as never,
    campaign_status: value("campaign_status") as never,
    campaign_funding: value("campaign_funding") as never,
    campaign_delivery: value("campaign_delivery") as never,
    campaign_trust: value("campaign_trust") as never,
    delayed: value("delayed") as never,
    status_group: value("status_group") as never,
    access_type: value("access_type") as never,
    reception: value("reception") as never,
  });
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" },
  });
}
