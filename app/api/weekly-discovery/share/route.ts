import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { redis } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "ravaj_weekly_share_visitor";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
const COUNTER_TTL_SECONDS = 60 * 60 * 24 * 70;

type ShareIdentity = {
  key: string;
  visitorId?: string;
  shouldSetCookie: boolean;
};

type CounterPayload = {
  count: number;
  position: number | null;
  nextPosition: number;
  alreadyShared: boolean;
  weekKey: string;
};

const RESERVE_POSITION_SCRIPT = `
local existing = redis.call("GET", KEYS[2])
if existing then
  local total = tonumber(redis.call("GET", KEYS[1]) or "0")
  return { tonumber(existing), total, 0 }
end

local position = redis.call("INCR", KEYS[1])
redis.call("SET", KEYS[2], tostring(position), "EX", ARGV[1])
redis.call("EXPIRE", KEYS[1], ARGV[1])
return { position, position, 1 }
`;

const ROLLBACK_POSITION_SCRIPT = `
local existing = tonumber(redis.call("GET", KEYS[2]) or "0")
local total = tonumber(redis.call("GET", KEYS[1]) or "0")

if existing == 0 then
  return { 0, total }
end

if existing == total then
  redis.call("DEL", KEYS[2])
  if total <= 1 then
    redis.call("DEL", KEYS[1])
    return { 1, 0 }
  end

  local nextTotal = redis.call("DECR", KEYS[1])
  return { 1, nextTotal }
end

return { 0, total }
`;

function normalizePositiveInteger(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

function tehranDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
  };
}

function currentWeekKey() {
  const parts = tehranDateParts();
  const localDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const daysSinceSaturday = (localDate.getUTCDay() + 1) % 7;
  localDate.setUTCDate(localDate.getUTCDate() - daysSinceSaturday);
  return localDate.toISOString().slice(0, 10);
}

function counterKey(weekKey: string) {
  return `weekly-discovery:share-count:${weekKey}`;
}

function positionKey(weekKey: string, identityKey: string) {
  return `weekly-discovery:share-position:${weekKey}:${identityKey}`;
}

function hashIdentity(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function resolveShareIdentity(): Promise<ShareIdentity> {
  const userId = await getSessionUserId().catch(() => null);
  if (userId) {
    return {
      key: hashIdentity(`user:${userId}`),
      shouldSetCookie: false,
    };
  }

  const store = await cookies();
  const existingVisitorId = store.get(VISITOR_COOKIE)?.value?.trim();
  if (existingVisitorId) {
    return {
      key: hashIdentity(`guest:${existingVisitorId}`),
      visitorId: existingVisitorId,
      shouldSetCookie: false,
    };
  }

  const visitorId = crypto.randomBytes(18).toString("hex");
  return {
    key: hashIdentity(`guest:${visitorId}`),
    visitorId,
    shouldSetCookie: true,
  };
}

function attachVisitorCookie(response: NextResponse, identity: ShareIdentity) {
  if (identity.shouldSetCookie && identity.visitorId) {
    response.cookies.set(VISITOR_COOKIE, identity.visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VISITOR_COOKIE_MAX_AGE,
    });
  }
  return response;
}

function jsonResponse(payload: CounterPayload, identity: ShareIdentity) {
  return attachVisitorCookie(NextResponse.json(payload), identity);
}

export async function GET() {
  const weekKey = currentWeekKey();
  const identity = await resolveShareIdentity();

  try {
    const [countValue, positionValue] = await Promise.all([
      redis.get(counterKey(weekKey)),
      redis.get(positionKey(weekKey, identity.key)),
    ]);

    const count = normalizePositiveInteger(countValue);
    const position = normalizePositiveInteger(positionValue) || null;

    return jsonResponse(
      {
        count,
        position,
        nextPosition: position ?? count + 1,
        alreadyShared: position !== null,
        weekKey,
      },
      identity,
    );
  } catch (error) {
    console.error("Weekly share counter read failed", error);
    return attachVisitorCookie(
      NextResponse.json(
        {
          error: "شمارنده اشتراک فعلاً در دسترس نیست.",
          count: null,
          position: null,
          nextPosition: null,
          alreadyShared: false,
          weekKey,
        },
        { status: 503 },
      ),
      identity,
    );
  }
}

export async function POST() {
  const weekKey = currentWeekKey();
  const identity = await resolveShareIdentity();
  const countKey = counterKey(weekKey);
  const userPositionKey = positionKey(weekKey, identity.key);

  try {
    const result = (await redis.eval(
      RESERVE_POSITION_SCRIPT,
      2,
      countKey,
      userPositionKey,
      String(COUNTER_TTL_SECONDS),
    )) as [number | string, number | string, number | string];

    const position = normalizePositiveInteger(result?.[0]);
    const count = normalizePositiveInteger(result?.[1]);
    const created = Number(result?.[2]) === 1;

    return attachVisitorCookie(
      NextResponse.json({
        count,
        position,
        nextPosition: position || count + 1,
        alreadyShared: true,
        created,
        weekKey,
      }),
      identity,
    );
  } catch (error) {
    console.error("Weekly share counter reservation failed", error);
    return attachVisitorCookie(
      NextResponse.json(
        {
          error: "ثبت جایگاه اشتراک انجام نشد.",
          count: null,
          position: null,
          nextPosition: null,
          alreadyShared: false,
          created: false,
          weekKey,
        },
        { status: 503 },
      ),
      identity,
    );
  }
}

export async function DELETE() {
  const weekKey = currentWeekKey();
  const identity = await resolveShareIdentity();
  const countKey = counterKey(weekKey);
  const userPositionKey = positionKey(weekKey, identity.key);

  try {
    const result = (await redis.eval(
      ROLLBACK_POSITION_SCRIPT,
      2,
      countKey,
      userPositionKey,
    )) as [number | string, number | string];

    const rolledBack = Number(result?.[0]) === 1;
    const count = normalizePositiveInteger(result?.[1]);

    const currentPosition = rolledBack
      ? null
      : normalizePositiveInteger(await redis.get(userPositionKey)) || null;

    return attachVisitorCookie(
      NextResponse.json({
        count,
        position: currentPosition,
        nextPosition: currentPosition ?? count + 1,
        alreadyShared: currentPosition !== null,
        rolledBack,
        weekKey,
      }),
      identity,
    );
  } catch (error) {
    console.error("Weekly share counter rollback failed", error);
    return attachVisitorCookie(
      NextResponse.json(
        {
          error: "بازگردانی جایگاه اشتراک انجام نشد.",
          count: null,
          position: null,
          nextPosition: null,
          alreadyShared: false,
          rolledBack: false,
          weekKey,
        },
        { status: 503 },
      ),
      identity,
    );
  }
}
