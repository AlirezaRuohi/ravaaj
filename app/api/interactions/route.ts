import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { scheduleMonitoringTask } from "@/lib/observability/security-activity";
import { checkProductVoteBurst } from "@/lib/observability/vote-burst";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { getSessionUserId } from "@/lib/auth/session";
import {
  getEntityCounts,
  getEntityState,
  isEntityType,
  isInteractionType,
  publicEntityExists,
  setEntityInteractionState,
} from "@/lib/data/interactions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const entityType = url.searchParams.get("entityType");
  const slug = url.searchParams.get("slug");
  if (!isEntityType(entityType) || !slug) {
    return NextResponse.json({ message: "پارامتر نامعتبر است." }, { status: 400 });
  }

  if (!(await publicEntityExists(entityType, slug))) {
    return NextResponse.json({ message: "مورد عمومی پیدا نشد." }, { status: 404 });
  }

  const userId = await getSessionUserId();
  const counts = await getEntityCounts(entityType, slug);
  const state = userId
    ? await getEntityState(userId, entityType, slug)
    : { save: false, support: false, follow: false, vote: false };

  return NextResponse.json({ loggedIn: Boolean(userId), state, counts });
}

export async function POST(req: Request) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ message: "برای این کار ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "interaction-user", identifier: userId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const parsed = await readBoundedJsonObject(req, 16 * 1024);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status });
  const body = parsed.value as { entityType?: string; slug?: string; type?: string; desiredState?: boolean; requestId?: string; analyticsContext?: { sessionId?: string; anonymousId?: string; acquisitionChannel?: string; discoveryPlacement?: string } };
  if (!isEntityType(body.entityType) || !body.slug || !isInteractionType(body.type)) {
    return NextResponse.json({ message: "درخواست نامعتبر است." }, { status: 400 });
  }
  if (!(await publicEntityExists(body.entityType, body.slug))) {
    return NextResponse.json({ message: "مورد عمومی پیدا نشد." }, { status: 404 });
  }

  const desiredState = typeof body.desiredState === "boolean"
    ? body.desiredState
    : !(await getEntityState(userId, body.entityType, body.slug))[body.type];
  const requestId =
    typeof body.requestId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId)
      ? body.requestId
      : undefined;
  try {
    const result = await setEntityInteractionState(
      userId,
      body.entityType,
      body.slug,
      body.type,
      desiredState,
      requestId,
      body.analyticsContext,
    );
    const productId = result.productId;
    if (productId && body.type === "vote" && desiredState && result.active && !result.duplicate) {
      scheduleMonitoringTask("vote_burst", () => checkProductVoteBurst(productId));
    }
    return NextResponse.json({
      ok: true,
      active: result.active,
      type: result.type,
      counts: result.counts,
      duplicate: result.duplicate,
      requestId: result.requestId,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_INTERACTION_REQUEST_ID_CONFLICT") {
      return NextResponse.json({ message: "requestId قبلاً برای فرمان دیگری استفاده شده است." }, { status: 409 });
    }
    throw error;
  }

  });
}
