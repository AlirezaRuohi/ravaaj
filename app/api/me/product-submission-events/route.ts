import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { parseProductFormEvent } from "@/lib/products/submission-funnel";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin && request.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const userId = await getSessionUserId();
  if (!userId) return new Response(null, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-submission-funnel", userId, { limit: 100, windowSeconds: 3600 });
  if (limited) return limited;
  const input = await readBoundedJsonObject(request, 2048);
  if (!input.ok) return new Response(null, { status: input.status });
  const event = parseProductFormEvent(input.value);
  if (!event) return new Response(null, { status: 400 });
  try {
    // Session-level deduplication belongs in the aggregate; these inputs have no content, identity, or IP.
    await prisma.analyticsEvent.create({ data: event, select: { id: true } });
    return new Response(null, { status: 204 });
  } catch {
    console.warn("Product form telemetry unavailable");
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
