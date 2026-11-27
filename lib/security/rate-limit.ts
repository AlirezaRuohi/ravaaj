import crypto from "crypto";
import { redis } from "@/lib/redis";

type RateLimitOptions = {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
};

function safeKeyPart(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 32);
}

export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

type LocalDenyEntry = { resetAt: number; remaining: 0 };
type LocalBurstEntry = { count: number; resetAt: number };

const globalRateLimitState = globalThis as unknown as {
  rawagLocalRateLimitDenials?: Map<string, LocalDenyEntry>;
  rawagLocalBurstLimits?: Map<string, LocalBurstEntry>;
};

const localRateLimitDenials = globalRateLimitState.rawagLocalRateLimitDenials ?? new Map<string, LocalDenyEntry>();
const localBurstLimits = globalRateLimitState.rawagLocalBurstLimits ?? new Map<string, LocalBurstEntry>();
if (!globalRateLimitState.rawagLocalRateLimitDenials) globalRateLimitState.rawagLocalRateLimitDenials = localRateLimitDenials;
if (!globalRateLimitState.rawagLocalBurstLimits) globalRateLimitState.rawagLocalBurstLimits = localBurstLimits;

const MAX_LOCAL_RATE_LIMIT_ENTRIES = 10_000;

function trimMap<T extends { resetAt: number }>(map: Map<string, T>, now: number) {
  if (map.size <= MAX_LOCAL_RATE_LIMIT_ENTRIES) return;
  for (const [candidate, value] of map) {
    if (value.resetAt <= now) map.delete(candidate);
  }
  while (map.size > MAX_LOCAL_RATE_LIMIT_ENTRIES) {
    const oldest = map.keys().next().value as string | undefined;
    if (!oldest) break;
    map.delete(oldest);
  }
}

function localDenyKey(namespace: string, identifier: string) {
  return `${namespace}:${safeKeyPart(identifier)}`;
}

/**
 * Distributed fixed-window limiter with a zero-network deny cache.
 *
 * Once Redis says an actor is blocked, repeated requests from the same warm
 * serverless instance are rejected locally until Redis' existing TTL expires.
 * This is fail-closed only: local memory can deny traffic, but can never grant
 * traffic that Redis denied. It therefore reduces Redis cost during floods
 * without weakening the distributed security boundary.
 */
export async function consumeRateLimit({
  namespace,
  identifier,
  limit,
  windowSeconds,
}: RateLimitOptions): Promise<RateLimitResult> {
  const now = Date.now();
  const denyKey = localDenyKey(namespace, identifier);
  const localDeny = localRateLimitDenials.get(denyKey);
  if (localDeny) {
    if (localDeny.resetAt > now) {
      return {
        allowed: false,
        remaining: 0,
        retryAfter: Math.max(1, Math.ceil((localDeny.resetAt - now) / 1000)),
      };
    }
    localRateLimitDenials.delete(denyKey);
  }

  const safeWindow = Math.max(1, Math.floor(windowSeconds));
  const safeLimit = Math.max(1, Math.floor(limit));
  const key = `rate:${namespace}:${safeKeyPart(identifier)}`;
  const result = (await redis.eval(
    `
      local current = tonumber(redis.call('GET', KEYS[1]) or '0')
      local ttl = redis.call('TTL', KEYS[1])

      -- Requests already over budget must not keep mutating Redis. Keep the
      -- original fixed-window deadline and return it without another INCR.
      if current >= tonumber(ARGV[2]) then
        if ttl < 1 then
          redis.call('EXPIRE', KEYS[1], ARGV[1])
          ttl = tonumber(ARGV[1])
        end
        return { tonumber(ARGV[2]) + 1, ttl }
      end

      local count = redis.call('INCR', KEYS[1])
      if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
      ttl = redis.call('TTL', KEYS[1])
      if ttl < 0 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
        ttl = tonumber(ARGV[1])
      end
      return { count, ttl }
    `,
    1,
    key,
    safeWindow,
    safeLimit,
  )) as [number | string, number | string];

  const count = Number(result?.[0] ?? 0);
  const ttl = Math.max(1, Number(result?.[1] ?? safeWindow));
  const allowed = count <= safeLimit;

  if (!allowed) {
    localRateLimitDenials.set(denyKey, { resetAt: now + ttl * 1000, remaining: 0 });
    trimMap(localRateLimitDenials, now);
  }

  return {
    allowed,
    remaining: Math.max(0, safeLimit - count),
    retryAfter: ttl,
  };
}


type LocalBurstOptions = {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
};

/**
 * Zero-network burst shield. This is deliberately only a first line of defense:
 * serverless instances do not share memory, so authoritative limits still live
 * in Redis/Edge WAF. Its purpose is to make a same-instance burst cheap instead
 * of turning every rejected request into a Redis command.
 */
export function consumeLocalBurstLimit({
  namespace,
  identifier,
  limit,
  windowSeconds,
}: LocalBurstOptions): RateLimitResult {
  const now = Date.now();
  const windowMs = Math.max(1, Math.floor(windowSeconds)) * 1000;
  const key = `${namespace}:${safeKeyPart(identifier)}`;
  const current = localBurstLimits.get(key);
  const entry = !current || current.resetAt <= now
    ? { count: 0, resetAt: now + windowMs }
    : current;
  entry.count += 1;
  localBurstLimits.set(key, entry);

  trimMap(localBurstLimits, now);

  const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfter,
  };
}

export function rateLimitResponse(
  retryAfter: number,
  message = "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.",
  code?: string,
) {
  return Response.json(
    { ok: false, message, retryAfter, ...(code ? { code } : {}) },
    { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } }
  );
}

export async function authenticatedWriteRateLimit(
  namespace: string,
  userId: string,
  options: { limit?: number; windowSeconds?: number } = {},
) {
  const result = await consumeRateLimit({
    namespace: `authenticated-write:${namespace}`,
    identifier: userId,
    limit: options.limit ?? 60,
    windowSeconds: options.windowSeconds ?? 10 * 60,
  });
  return result.allowed ? null : rateLimitResponse(result.retryAfter);
}
