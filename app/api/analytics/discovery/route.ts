import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { parseProductFormEvent } from "@/lib/products/submission-funnel";
import { cleanSearchGapCategory, cleanSearchGapQuery, SEARCH_GAP_SOURCE } from "@/lib/search/discovery-telemetry";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return new Response(null, { status: 403 });
  const input = await readBoundedJsonObject(request, 1024);
  if (!input.ok) return new Response(null, { status: input.status });
  const { event, query, surface, sessionKey, dimension } = input.value;

  let data;
  if (event === "entry_clicked") {
    data = parseProductFormEvent({ sessionKey, event, mode: "create" });
    if (!data) return new Response(null, { status: 400 });
  } else if (event === "search_empty" && (surface === "directory" || surface === "global")) {
    if (dimension !== "query" && dimension !== "category") return new Response(null, { status: 400 });
    const term = dimension === "category" ? cleanSearchGapCategory(query) : cleanSearchGapQuery(query);
    if (!term) return new Response(null, { status: 400 });
    data = { source: SEARCH_GAP_SOURCE, eventType: event, metadata: { term, surface, dimension } };
  } else {
    return new Response(null, { status: 400 });
  }

  try {
    const limit = await consumeRateLimit({
      namespace: "public-discovery-events",
      identifier: getClientIp(request),
      limit: 30,
      windowSeconds: 3600,
    });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    await prisma.analyticsEvent.create({ data, select: { id: true } });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
