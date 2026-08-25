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
