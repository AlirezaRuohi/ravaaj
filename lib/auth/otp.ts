import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

// OTP lives in Redis (ephemeral, TTL-based). The delivery channel never stores
// or logs the plaintext code after it has been sent.
const OTP_TTL_SECONDS = Math.min(600, Math.max(180, Number(process.env.OTP_TTL_SECONDS) || 300));
const MAX_ATTEMPTS = 5;
// This lock only covers the provider call. Normal users can request a new code
// after the existing one-minute cooldown; abuse is handled by the separate
// block key below.
export const OTP_SEND_RESERVATION_SECONDS = Math.max(60, Math.min(120, Number(process.env.OTP_SEND_LOCK_SECONDS) || 60));
export const OTP_SEND_BLOCK_SECONDS = Math.max(15 * 60, OTP_TTL_SECONDS);

function key(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  return `otp:${digest}`;
}

function sendReservationKey(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  // Keep reservation/block keys in the same Redis Cluster hash slot because
  // reserveOtpSend touches both keys in one Lua script.
  return `otp-send:{${digest}}:reservation`;
}

function sendBlockKey(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  return `otp-send:{${digest}}:block`;
}

function hash(identifier: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${identifier}:${code}`).digest("hex");
}

export async function createOtp(identifier: string) {
  const code = String(crypto.randomInt(10000, 100000)); // random 5-digit
  await redis.set(
    key(identifier),
    JSON.stringify({ codeHash: hash(identifier, code), attempts: 0 }),
    "EX",
    OTP_TTL_SECONDS,
  );
  return { code, expiresIn: OTP_TTL_SECONDS };
}

export type OtpSendReservation =
  | { acquired: true; token: string; retryAfter: 0 }
  | {
      acquired: false;
      token: null;
      retryAfter: number;
      reason: "blocked" | "in-flight";
    };

/**
 * Reserve the right to deliver one OTP for an identity. SET NX makes this
 * safe across concurrent requests and across server instances.
 */
export async function reserveOtpSend(
  identifier: string,
  ttlSeconds = OTP_SEND_RESERVATION_SECONDS,
): Promise<OtpSendReservation> {
  const keyName = sendReservationKey(identifier);
  const token = crypto.randomBytes(24).toString("hex");
  const ttl = Math.max(1, Math.floor(ttlSeconds));
  const blockTtl = OTP_SEND_BLOCK_SECONDS;
  // Check/renew the abuse block and acquire the reservation in one Redis
  // transaction. Keeping both decisions in Lua prevents a blocked concurrent
  // request from slipping through between separate GET/SET calls.
  const result = (await redis.eval(
    `
      -- EXISTS is intentional: TTL can be 0 during the final subsecond while
      -- the key still exists. Renew the deny window in the same transaction so
      -- a request can never slip through between the check and renewal.
      if redis.call('EXISTS', KEYS[2]) == 1 then
        redis.call('SET', KEYS[2], '1', 'EX', ARGV[3])
        return {-1, tonumber(ARGV[3])}
      end
      local acquired = redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2], 'NX')
      if acquired then return {1, 0} end
      local currentTtl = redis.call('TTL', KEYS[1])
      if currentTtl == -1 then
        redis.call('EXPIRE', KEYS[1], ARGV[2])
        currentTtl = tonumber(ARGV[2])
      elseif currentTtl < 1 then
        currentTtl = 1
      end
      return {0, currentTtl}
    `,
    2,
    keyName,
    sendBlockKey(identifier),
    token,
    ttl,
    blockTtl,
  )) as [number | string, number | string];
  const status = Number(result?.[0] ?? 0);
  const retryAfter = Number(result?.[1] ?? 0);
  if (status === 1) return { acquired: true, token, retryAfter: 0 };

  return {
    acquired: false,
    token: null,
    retryAfter: retryAfter > 0 ? retryAfter : ttl,
    reason: status === -1 ? "blocked" : "in-flight",
  };
}

export async function getOtpSendBlock(identifier: string) {
  const ttl = Number(await redis.ttl(sendBlockKey(identifier)));
  // Redis reports 0 during the final subsecond and -1 for a persistent key;
  // both still mean that the block key exists. Only -2 means "missing".
  if (ttl !== -2) {
    return {
      blocked: true as const,
      retryAfter: ttl > 0 ? ttl : OTP_SEND_BLOCK_SECONDS,
    };
  }
  return { blocked: false as const, retryAfter: 0 };
}

/** Extend the abuse block while the identity keeps sending over-limit traffic. */
export async function blockOtpSend(
  identifier: string,
  ttlSeconds = OTP_SEND_BLOCK_SECONDS,
) {
  const ttl = Math.max(1, Math.floor(ttlSeconds));
  await redis.set(sendBlockKey(identifier), "1", "EX", ttl);
  return ttl;
}

/** Release only the reservation owned by this request. */
export async function releaseOtpSend(identifier: string, token: string) {
  await redis.eval(
    `
      if redis.call('GET', KEYS[1]) == ARGV[1] then
        return redis.call('DEL', KEYS[1])
      end
      return 0
    `,
    1,
    sendReservationKey(identifier),
    token,
  );
}

export async function verifyOtp(
  identifier: string,
  code: string,
  options?: { consume?: boolean },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const consume = options?.consume !== false;
  const result = Number(await redis.eval(
    `
      local raw = redis.call('GET', KEYS[1])
      if not raw then return 0 end
      local data = cjson.decode(raw)
      if tonumber(data.attempts or 0) >= tonumber(ARGV[2]) then
        redis.call('DEL', KEYS[1])
        return -2
      end
      if data.codeHash ~= ARGV[1] then
        data.attempts = tonumber(data.attempts or 0) + 1
        if data.attempts >= tonumber(ARGV[2]) then
          redis.call('DEL', KEYS[1])
          return -2
        end
        local ttl = redis.call('TTL', KEYS[1])
        if ttl < 1 then ttl = tonumber(ARGV[3]) end
        redis.call('SET', KEYS[1], cjson.encode(data), 'EX', ttl)
        return -1
      end
      if ARGV[4] == '1' then
        redis.call('DEL', KEYS[1])
      end
      return 1
    `,
    1,
    key(identifier),
    hash(identifier, code),
    MAX_ATTEMPTS,
    OTP_TTL_SECONDS,
    consume ? "1" : "0",
  ));

  if (result === 1) return { ok: true };
  if (result === -1) return { ok: false, message: "کد واردشده درست نیست." };
  if (result === -2) return { ok: false, message: "تعداد تلاش‌ها زیاد شد. لطفاً دوباره کد بگیر." };
  return { ok: false, message: "کد تایید پیدا نشد یا منقضی شده. لطفاً دوباره کد بگیر." };
}

export async function deleteOtp(identifier: string) {
  await redis.del(key(identifier));
}
