import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getPublicEntityInteractionBatch, isEntityType } from "@/lib/data/interactions";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { MAX_INTERACTION_BATCH } from "@/lib/interactions/batch-loader";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

// Read-only POST keeps Persian slug batches within URL limits.
export async function POST(request: Request) {
  const parsed = await readBoundedJsonObject(request, 64 * 1024);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status, headers });
  const { entityType, slugs } = parsed.value;
  if (!isEntityType(entityType) || !Array.isArray(slugs) || !slugs.length || slugs.length > MAX_INTERACTION_BATCH ||
      slugs.some((slug) => typeof slug !== "string" || !slug.trim() || slug.length > 180)) {
    return NextResponse.json({ message: "پارامتر نامعتبر است." }, { status: 400, headers });
  }
  const userId = await getSessionUserId();
  const limit = await consumeRateLimit({ namespace: "interaction-batch-read", identifier: userId ?? getClientIp(request), limit: 120, windowSeconds: 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const items = await getPublicEntityInteractionBatch(entityType, slugs as string[], userId);
  return NextResponse.json({ loggedIn: Boolean(userId), items }, { headers });
}
