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

export async function consumeRateLimit({
  namespace,
  identifier,
  limit,
  windowSeconds,
}: RateLimitOptions): Promise<RateLimitResult> {
  const key = `rate:${namespace}:${safeKeyPart(identifier)}`;
  const result = (await redis.eval(
    `
      local count = redis.call('INCR', KEYS[1])
      if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
      local ttl = redis.call('TTL', KEYS[1])
      -- Repair legacy counters left without an expiry by the old two-command
      -- implementation if the process died between INCR and EXPIRE.
      if ttl < 0 then
        redis.call('EXPIRE', KEYS[1], ARGV[1])
        ttl = tonumber(ARGV[1])
      end
      return { count, ttl }
    `,
    1,
    key,
    Math.max(1, Math.floor(windowSeconds)),
  )) as [number | string, number | string];
  const count = Number(result?.[0] ?? 0);
  const ttl = Number(result?.[1] ?? 0);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfter: ttl > 0 ? ttl : windowSeconds,
  };
}


type LocalBurstOptions = {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
};

type LocalBurstEntry = { count: number; resetAt: number };

const globalForLocalBurst = globalThis as unknown as {
  rawagLocalBurstLimits?: Map<string, LocalBurstEntry>;
};

const localBurstLimits = globalForLocalBurst.rawagLocalBurstLimits ?? new Map<string, LocalBurstEntry>();
if (!globalForLocalBurst.rawagLocalBurstLimits) globalForLocalBurst.rawagLocalBurstLimits = localBurstLimits;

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

  // Bound per-instance memory under high-cardinality bot traffic. Expired keys
  // are removed first; if still oversized, discard oldest insertion entries.
  if (localBurstLimits.size > 10_000) {
    for (const [candidate, value] of localBurstLimits) {
      if (value.resetAt <= now) localBurstLimits.delete(candidate);
    }
    while (localBurstLimits.size > 10_000) {
      const oldest = localBurstLimits.keys().next().value as string | undefined;
      if (!oldest) break;
      localBurstLimits.delete(oldest);
    }
  }

  const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfter,
  };
}

export function rateLimitResponse(retryAfter: number, message = "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.") {
  return Response.json(
    { ok: false, message, retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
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
