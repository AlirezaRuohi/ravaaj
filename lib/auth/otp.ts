import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";
import type { AuthChannel } from "@/lib/auth/identity";

// OTP challenges are short-lived security state. Redis remains the fast store,
// but request traffic is separated from delivery traffic: rejected requests do
// not extend recipient cooldowns or consume recipient SMS/email delivery budget.
const OTP_TTL_SECONDS = Math.min(600, Math.max(180, Number(process.env.OTP_TTL_SECONDS) || 300));
const MAX_ATTEMPTS = 5;

// The reservation is intentionally longer than the provider HTTP timeout. If a
// function dies after dispatching a request, this lease prevents an immediate
// duplicate send while the provider outcome is unknown.
export const OTP_SEND_RESERVATION_SECONDS = Math.max(
  60,
  Math.min(180, Number(process.env.OTP_SEND_LOCK_SECONDS) || 120),
);
export const OTP_SEND_COOLDOWN_SECONDS = Math.max(
  30,
  Math.min(300, Number(process.env.OTP_SEND_COOLDOWN_SECONDS) || 60),
);
export const OTP_DELIVERY_UNCERTAIN_SECONDS = Math.max(
  OTP_SEND_COOLDOWN_SECONDS,
  Math.min(300, Number(process.env.OTP_DELIVERY_UNCERTAIN_SECONDS) || 90),
);

const OTP_RECIPIENT_SHORT_WINDOW_SECONDS = 15 * 60;
const OTP_RECIPIENT_DAILY_WINDOW_SECONDS = 24 * 60 * 60;
const OTP_RECIPIENT_SHORT_LIMIT = Math.max(1, Number(process.env.OTP_RECIPIENT_15M_LIMIT) || 3);
const OTP_RECIPIENT_DAILY_LIMIT = Math.max(
  OTP_RECIPIENT_SHORT_LIMIT,
  Number(process.env.OTP_RECIPIENT_24H_LIMIT) || 8,
);

// Manual blocks are still supported for incident response, but unlike the old
// implementation they are absolute: denied traffic never refreshes the TTL.
export const OTP_SEND_BLOCK_SECONDS = Math.max(15 * 60, OTP_TTL_SECONDS);

function challengeKey(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  return `otp:${digest}`;
}

function deliveryDigest(recipient: string) {
  return crypto.createHash("sha256").update(recipient).digest("hex");
}

function sendReservationKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:reservation`;
}

function sendCooldownKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:cooldown`;
}

function sendUncertainKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:uncertain`;
}

function sendShortBudgetKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:budget-15m`;
}

function sendDailyBudgetKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:budget-24h`;
}

function sendBlockKey(recipient: string) {
  const digest = deliveryDigest(recipient);
  return `otp-send:{${digest}}:block`;
}

function hash(identifier: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${identifier}:${code}`).digest("hex");
}

function deriveOtpCode(identifier: string, challengeId: string) {
  const digest = crypto
    .createHmac("sha256", sessionSigningSecret())
    .update(`otp-code:${identifier}:${challengeId}`)
    .digest("hex");
  // 48 bits stay below Number.MAX_SAFE_INTEGER. Mapping to 90,000 values gives
  // a stable five-digit code for the lifetime of one challenge.
  const value = Number.parseInt(digest.slice(0, 12), 16) % 90_000;
  return String(10_000 + value);
}

/**
 * Create an OTP challenge or reuse the existing live challenge. Resends within
 * the same TTL therefore deliver the same code instead of invalidating a code
 * that may still be in transit from the provider.
 */
export async function createOtp(identifier: string) {
  const proposedChallengeId = crypto.randomBytes(24).toString("hex");
  const proposedCode = deriveOtpCode(identifier, proposedChallengeId);
  const result = (await redis.eval(
    `
      local raw = redis.call('GET', KEYS[1])
      if raw then
        local ok, data = pcall(cjson.decode, raw)
        if ok and data.challengeId then
          local ttl = redis.call('TTL', KEYS[1])
          if ttl < 1 then ttl = 1 end
          return {0, data.challengeId, ttl}
        end
      end
      redis.call('SET', KEYS[1], cjson.encode({
        challengeId = ARGV[1],
        codeHash = ARGV[2],
        attempts = 0
      }), 'EX', ARGV[3])
      return {1, ARGV[1], tonumber(ARGV[3])}
    `,
    1,
    challengeKey(identifier),
    proposedChallengeId,
    hash(identifier, proposedCode),
    OTP_TTL_SECONDS,
  )) as [number | string, string, number | string];

  const createdNew = Number(result?.[0] ?? 0) === 1;
  const challengeId = String(result?.[1] || proposedChallengeId);
  const expiresIn = Math.max(1, Number(result?.[2] ?? OTP_TTL_SECONDS));
  return {
    code: deriveOtpCode(identifier, challengeId),
    expiresIn,
    createdNew,
  };
}

export type OtpSendReservation =
  | { acquired: true; token: string; retryAfter: 0 }
  | {
      acquired: false;
      token: null;
      retryAfter: number;
      reason: "blocked" | "in-flight" | "cooldown" | "delivery-unknown" | "recipient-limit";
    };

/**
 * Reserve one provider delivery for a recipient. The budget is based on
 * accepted/possibly-accepted provider calls, never on rejected HTTP requests.
 * This prevents an attacker from extending a victim's lock simply by retrying.
 */
export async function reserveOtpSend(
  recipient: string,
  ttlSeconds = OTP_SEND_RESERVATION_SECONDS,
): Promise<OtpSendReservation> {
  const token = crypto.randomBytes(24).toString("hex");
  const ttl = Math.max(1, Math.floor(ttlSeconds));
  const result = (await redis.eval(
    `
      local function active_ttl(key, repairTtl)
        local current = redis.call('TTL', key)
        if current == -1 then
          redis.call('EXPIRE', key, repairTtl)
          return tonumber(repairTtl)
        end
        if current == 0 then return 1 end
        return current
      end

      if redis.call('EXISTS', KEYS[6]) == 1 then
        local blockTtl = active_ttl(KEYS[6], ARGV[6])
        return {-1, blockTtl}
      end

      if redis.call('EXISTS', KEYS[3]) == 1 then
        local uncertainTtl = active_ttl(KEYS[3], ARGV[3])
        return {-2, uncertainTtl}
      end

      if redis.call('EXISTS', KEYS[2]) == 1 then
        local cooldownTtl = active_ttl(KEYS[2], ARGV[2])
        return {-3, cooldownTtl}
      end

      local shortCount = tonumber(redis.call('GET', KEYS[4]) or '0')
      local dailyCount = tonumber(redis.call('GET', KEYS[5]) or '0')
      local shortLimited = shortCount >= tonumber(ARGV[4])
      local dailyLimited = dailyCount >= tonumber(ARGV[5])
      if shortLimited or dailyLimited then
        local retry = 1
        if shortLimited then
          retry = math.max(retry, active_ttl(KEYS[4], ARGV[7]))
        end
        if dailyLimited then
          retry = math.max(retry, active_ttl(KEYS[5], ARGV[8]))
        end
        return {-4, retry}
      end

      local acquired = redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[9], 'NX')
      if acquired then return {1, 0} end
      local currentTtl = active_ttl(KEYS[1], ARGV[9])
      if currentTtl < 1 then currentTtl = 1 end
      return {0, currentTtl}
    `,
    6,
    sendReservationKey(recipient),
    sendCooldownKey(recipient),
    sendUncertainKey(recipient),
    sendShortBudgetKey(recipient),
    sendDailyBudgetKey(recipient),
    sendBlockKey(recipient),
    token,
    OTP_SEND_COOLDOWN_SECONDS,
    OTP_DELIVERY_UNCERTAIN_SECONDS,
    OTP_RECIPIENT_SHORT_LIMIT,
    OTP_RECIPIENT_DAILY_LIMIT,
    OTP_SEND_BLOCK_SECONDS,
    OTP_RECIPIENT_SHORT_WINDOW_SECONDS,
    OTP_RECIPIENT_DAILY_WINDOW_SECONDS,
    ttl,
  )) as [number | string, number | string];

  const status = Number(result?.[0] ?? 0);
  const retryAfter = Math.max(1, Number(result?.[1] ?? ttl));
  if (status === 1) return { acquired: true, token, retryAfter: 0 };

  const reason: Exclude<OtpSendReservation, { acquired: true }>["reason"] =
    status === -1
      ? "blocked"
      : status === -2
        ? "delivery-unknown"
        : status === -3
          ? "cooldown"
          : status === -4
            ? "recipient-limit"
            : "in-flight";
  return { acquired: false, token: null, retryAfter, reason };
}

/** Record a successful or uncertain provider call and release its reservation. */
export async function completeOtpSend(
  recipient: string,
  token: string,
  outcome: "accepted" | "unknown",
) {
  const result = Number(await redis.eval(
    `
      if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end

      local shortCount = redis.call('INCR', KEYS[4])
      if shortCount == 1 then redis.call('EXPIRE', KEYS[4], ARGV[4]) end
      if redis.call('TTL', KEYS[4]) < 0 then redis.call('EXPIRE', KEYS[4], ARGV[4]) end

      local dailyCount = redis.call('INCR', KEYS[5])
      if dailyCount == 1 then redis.call('EXPIRE', KEYS[5], ARGV[5]) end
      if redis.call('TTL', KEYS[5]) < 0 then redis.call('EXPIRE', KEYS[5], ARGV[5]) end

      if ARGV[2] == 'unknown' then
        redis.call('SET', KEYS[3], '1', 'EX', ARGV[3])
      else
        redis.call('SET', KEYS[2], '1', 'EX', ARGV[6])
      end

      redis.call('DEL', KEYS[1])
      return 1
    `,
    5,
    sendReservationKey(recipient),
    sendCooldownKey(recipient),
    sendUncertainKey(recipient),
    sendShortBudgetKey(recipient),
    sendDailyBudgetKey(recipient),
    token,
    outcome,
    OTP_DELIVERY_UNCERTAIN_SECONDS,
    OTP_RECIPIENT_SHORT_WINDOW_SECONDS,
    OTP_RECIPIENT_DAILY_WINDOW_SECONDS,
    OTP_SEND_COOLDOWN_SECONDS,
  ));
  return result === 1;
}

/** Release only the reservation owned by this request without charging budget. */
export async function releaseOtpSend(recipient: string, token: string) {
  await redis.eval(
    `
      if redis.call('GET', KEYS[1]) == ARGV[1] then
        return redis.call('DEL', KEYS[1])
      end
      return 0
    `,
    1,
    sendReservationKey(recipient),
    token,
  );
}

/** Fixed incident-response block. Existing traffic never extends the deadline. */
export async function blockOtpSend(
  recipient: string,
  ttlSeconds = OTP_SEND_BLOCK_SECONDS,
) {
  const ttl = Math.max(1, Math.floor(ttlSeconds));
  const result = (await redis.eval(
    `
      local existing = redis.call('TTL', KEYS[1])
      if existing ~= -2 then
        if existing == -1 then
          redis.call('EXPIRE', KEYS[1], ARGV[1])
          return tonumber(ARGV[1])
        end
        if existing == 0 then return 1 end
        return existing
      end
      redis.call('SET', KEYS[1], '1', 'EX', ARGV[1], 'NX')
      return tonumber(ARGV[1])
    `,
    1,
    sendBlockKey(recipient),
    ttl,
  )) as number | string;
  return Math.max(1, Number(result ?? ttl));
}

export async function getOtpSendBlock(recipient: string) {
  const ttl = Number(await redis.ttl(sendBlockKey(recipient)));
  if (ttl !== -2) {
    return {
      blocked: true as const,
      retryAfter: ttl > 0 ? ttl : OTP_SEND_BLOCK_SECONDS,
    };
  }
  return { blocked: false as const, retryAfter: 0 };
}

type OtpProviderCapacityResult =
  | { allowed: true; retryAfter: 0 }
  | { allowed: false; retryAfter: number };

function providerLimits(channel: AuthChannel) {
  if (channel === "sms") {
    return {
      minute: Math.max(10, Number(process.env.OTP_SMS_GLOBAL_PER_MINUTE) || 200),
      hour: Math.max(100, Number(process.env.OTP_SMS_GLOBAL_PER_HOUR) || 5_000),
    };
  }
  return {
    minute: Math.max(20, Number(process.env.OTP_EMAIL_GLOBAL_PER_MINUTE) || 400),
    hour: Math.max(200, Number(process.env.OTP_EMAIL_GLOBAL_PER_HOUR) || 10_000),
  };
}

/** Last-resort global circuit breaker before an external OTP provider call. */
export async function reserveOtpProviderCapacity(channel: AuthChannel): Promise<OtpProviderCapacityResult> {
  const limits = providerLimits(channel);
  const slot = channel === "sms" ? "sms" : "email";
  const result = (await redis.eval(
    `
      local minuteCount = tonumber(redis.call('GET', KEYS[1]) or '0')
      local hourCount = tonumber(redis.call('GET', KEYS[2]) or '0')
      if minuteCount >= tonumber(ARGV[1]) or hourCount >= tonumber(ARGV[2]) then
        local minuteTtl = redis.call('TTL', KEYS[1])
        local hourTtl = redis.call('TTL', KEYS[2])
        local retry = 1
        if minuteCount >= tonumber(ARGV[1]) then retry = math.max(retry, minuteTtl > 0 and minuteTtl or 60) end
        if hourCount >= tonumber(ARGV[2]) then retry = math.max(retry, hourTtl > 0 and hourTtl or 3600) end
        return {0, retry}
      end

      minuteCount = redis.call('INCR', KEYS[1])
      if minuteCount == 1 then redis.call('EXPIRE', KEYS[1], 60) end
      if redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], 60) end
      hourCount = redis.call('INCR', KEYS[2])
      if hourCount == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
      if redis.call('TTL', KEYS[2]) < 0 then redis.call('EXPIRE', KEYS[2], 3600) end
      return {1, 0}
    `,
    2,
    `otp-provider:{${slot}}:minute`,
    `otp-provider:{${slot}}:hour`,
    limits.minute,
    limits.hour,
  )) as [number | string, number | string];

  if (Number(result?.[0] ?? 0) === 1) return { allowed: true, retryAfter: 0 };
  return { allowed: false, retryAfter: Math.max(1, Number(result?.[1] ?? 60)) };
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
    challengeKey(identifier),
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
  await redis.del(challengeKey(identifier));
}
