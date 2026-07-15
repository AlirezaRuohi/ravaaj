import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getCurrentWeeklyPeriod } from "@/lib/data/weekly-period";
import { redis } from "@/lib/redis";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "weekly_discovery_share_visitor";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
const VISITOR_RANK_TTL_SECONDS = 60 * 60 * 24 * 45;
const SHARE_LOCK_TTL_SECONDS = 15;

type ShareIdentity = {
  identity: string;
  visitorId?: string;
  createdVisitorCookie: boolean;
};

function counterKey() {
  const period = getCurrentWeeklyPeriod();
  return {
    key: `weekly-discovery:share-count:${period.key}`,
    period,
  };
}

function rankKey(weekKey: string, identity: string) {
  return `weekly-discovery:share-rank:${weekKey}:${identity}`;
}

function lockKey(weekKey: string, identity: string) {
  return `weekly-discovery:share-lock:${weekKey}:${identity}`;
}

function normalizeCount(value: unknown) {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

async function resolveShareIdentity(): Promise<ShareIdentity> {
  const userId = await getSessionUserId();
  if (userId) {
    return {
      identity: `user:${userId}`,
      createdVisitorCookie: false,
    };
  }

  const store = await cookies();
  const currentVisitorId = store.get(VISITOR_COOKIE)?.value?.trim();
  if (currentVisitorId) {
    return {
      identity: `guest:${currentVisitorId}`,
      visitorId: currentVisitorId,
      createdVisitorCookie: false,
    };
  }

  const visitorId = crypto.randomBytes(18).toString("hex");
  return {
    identity: `guest:${visitorId}`,
    visitorId,
    createdVisitorCookie: true,
  };
}

function withVisitorCookie(response: NextResponse, shareIdentity: ShareIdentity) {
  if (shareIdentity.createdVisitorCookie && shareIdentity.visitorId) {
    response.cookies.set(VISITOR_COOKIE, shareIdentity.visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VISITOR_COOKIE_MAX_AGE,
    });
  }
  return response;
}

export async function GET() {
  const { key, period } = counterKey();
  const shareIdentity = await resolveShareIdentity();

  try {
    const [countValue, rankValue] = await Promise.all([
      redis.get(key),
      redis.get(rankKey(period.key, shareIdentity.identity)),
    ]);
    const count = normalizeCount(countValue);
    const viewerRank = normalizeCount(rankValue) || null;
    return withVisitorCookie(
      NextResponse.json({
        count,
        viewerRank,
        nextRank: count + 1,
        alreadyShared: viewerRank !== null,
        weekKey: period.key,
      }),
      shareIdentity,
    );
  } catch {
    return withVisitorCookie(
      NextResponse.json({ count: 0, viewerRank: null, nextRank: 1, alreadyShared: false, weekKey: period.key }),
      shareIdentity,
    );
  }
}

export async function POST(request: Request) {
  const limit = await consumeRateLimit({
    namespace: "weekly-share",
    identifier: getClientIp(request),
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const { key, period } = counterKey();
  const shareIdentity = await resolveShareIdentity();
  const identityKey = rankKey(period.key, shareIdentity.identity);
  const identityLockKey = lockKey(period.key, shareIdentity.identity);

  try {
    const existingRank = normalizeCount(await redis.get(identityKey));
    if (existingRank > 0) {
      const currentCount = normalizeCount(await redis.get(key));
      return withVisitorCookie(
        NextResponse.json({
          count: currentCount,
          viewerRank: existingRank,
          nextRank: currentCount + 1,
          alreadyShared: true,
          weekKey: period.key,
        }),
        shareIdentity,
      );
    }

    const lock = await redis.set(identityLockKey, "1", "EX", SHARE_LOCK_TTL_SECONDS, "NX");
    if (lock !== "OK") {
      const currentCount = normalizeCount(await redis.get(key));
      return withVisitorCookie(
        NextResponse.json({
          count: currentCount,
          viewerRank: null,
          nextRank: currentCount + 1,
          alreadyShared: false,
          weekKey: period.key,
        }),
        shareIdentity,
      );
    }

    const viewerRank = await redis.incr(key);
    await redis.set(identityKey, String(viewerRank), "EX", VISITOR_RANK_TTL_SECONDS);
    await redis.del(identityLockKey);

    return withVisitorCookie(
      NextResponse.json({
        count: viewerRank,
        viewerRank,
        nextRank: viewerRank + 1,
        alreadyShared: true,
        weekKey: period.key,
      }),
      shareIdentity,
    );
  } catch {
    await redis.del(identityLockKey).catch(() => undefined);
    return withVisitorCookie(
      NextResponse.json(
        {
          error: "ثبت شمارنده اشتراک انجام نشد.",
          count: null,
          viewerRank: null,
          nextRank: null,
          alreadyShared: false,
          weekKey: period.key,
        },
        { status: 503 },
      ),
      shareIdentity,
    );
  }
}
