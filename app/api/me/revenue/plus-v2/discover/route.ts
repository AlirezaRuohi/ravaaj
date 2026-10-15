import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { hasActiveAddonAccess } from "@/lib/revenue/plus-v2-addon-orders";
import {
  DiscoverV2Error, accountDiscoverState, listSelectionRequests, createSelectionRequest,
  setDiscoverPreference, discoverMatches, availablePartnerOffers, redeemPartnerOffer,
  createPartnerOffer, updateDiscoverChatSetting, listDiscoverThreads, readDiscoverThread, replyDiscoverChat,
  discoverV2Enabled,
} from "@/lib/revenue/plus-v2-discover";

export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
function err(error: unknown) {
  if (error instanceof DiscoverV2Error) return json({ ok: false, code: error.code, message: error.message }, error.httpStatus);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PHASE3_MIGRATION_PENDING", message: "زیرساخت این مرحله هنوز فعال نشده است." }, 503);
  console.error("[plus-v2-discover] error", error);
  return json({ ok: false, code: "INTERNAL_ERROR", message: "درخواست انجام نشد." }, 500);
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  try {
    const query = new URL(request.url).searchParams;
    const action = query.get("action") ?? "overview";
    if (action === "ad-policy") {
      const state = userId ? await accountDiscoverState(userId) : null;
      const addonAdFree = userId && state?.account.adFree !== true ? await hasActiveAddonAccess(userId, "ad-free") : false;
      return json({ ok: true, adFree: Boolean(state?.account.adFree || addonAdFree) });
    }
    if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
    if (!discoverV2Enabled()) return json({ ok: true, featureEnabled: false,
      account: (await accountDiscoverState(userId)).account, preferences: null, selectionRequests: [] });
    if (action === "threads") {
      const workspaceId = query.get("workspaceId") ?? undefined;
      return json({ ok: true, threads: await listDiscoverThreads({ userId, workspaceId }) });
    }
    if (action === "thread") {
      const threadId = query.get("threadId") ?? "";
      if (!threadId) return json({ ok: false, code: "INVALID_THREAD" }, 400);
      return json({ ok: true, thread: await readDiscoverThread({ userId, threadId }) });
    }
    if (action === "offers") return json({ ok: true, offers: await availablePartnerOffers(userId) });
    if (action === "matches") return json({ ok: true, matches: await discoverMatches({ userId }) });
    if (action !== "overview") return json({ ok: false, code: "INVALID_ACTION" }, 400);
    const state = await accountDiscoverState(userId);
    const [preferences, selectionRequests] = await Promise.all([
      prisma.plusV2DiscoverPreference.findUnique({ where: { userId },
        select: { categories: true, budgetMin: true, budgetMax: true, notificationsOptIn: true } }),
      listSelectionRequests(userId),
    ]);
    return json({ ok: true, featureEnabled: true, account: state.account,
      quotaGrant: state.quotaGrant ? { planKey: state.quotaGrant.planKey,
        currentPeriodEnd: state.quotaGrant.currentPeriodEnd } : null,
      preferences, selectionRequests });
  } catch (error) { return err(error); }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limited = await consumeRateLimit({ namespace: "plus-v2-discover-writes",
    identifier: userId, limit: 35, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).byteLength > 10_000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("invalid");
    body = value as Record<string, unknown>;
  } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const action = body.action;
  try {
    if (action === "selection") return json({ ok: true, result: await createSelectionRequest({
      userId, brief: body.brief, category: body.category, budgetMax: body.budgetMax,
    }) }, 201);
    if (action === "preferences") {
      if (typeof body.notificationsOptIn !== "boolean") return json({ ok: false, code: "INVALID_OPT_IN" }, 400);
      return json({ ok: true, result: await setDiscoverPreference({
        userId, categories: body.categories, budgetMin: body.budgetMin, budgetMax: body.budgetMax,
        notificationsOptIn: body.notificationsOptIn,
      }) });
    }
    if (action === "redeem") {
      const offerId = typeof body.offerId === "string" ? body.offerId : "";
      if (!offerId) return json({ ok: false, code: "INVALID_OFFER" }, 400);
      return json({ ok: true, result: await redeemPartnerOffer({ userId, offerId }) });
    }
    if (action === "create-offer") return json({ ok: true, result: await createPartnerOffer({
      userId, slug: String(body.slug ?? ""), title: body.title, terms: body.terms,
      capacity: body.capacity, startsAt: body.startsAt, endsAt: body.endsAt,
      redemptionCode: body.redemptionCode, redemptionUrl: body.redemptionUrl,
    }) }, 201);
    if (action === "chat-setting") {
      if (typeof body.preLaunchEnabled !== "boolean" || typeof body.postLaunchEnabled !== "boolean")
        return json({ ok: false, code: "INVALID_SETTING" }, 400);
      return json({ ok: true, result: await updateDiscoverChatSetting({
        userId, slug: String(body.slug ?? ""),
        preLaunchEnabled: body.preLaunchEnabled, postLaunchEnabled: body.postLaunchEnabled,
      }) });
    }
    if (action === "reply") return json({ ok: true, result: await replyDiscoverChat({
      userId, threadId: String(body.threadId ?? ""), body: body.message,
    }) }, 201);
    return json({ ok: false, code: "INVALID_ACTION" }, 400);
  } catch (error) { return err(error); }
}
