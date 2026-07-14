import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

// OTP lives in Redis (ephemeral, TTL-based). The delivery channel never stores
// or logs the plaintext code after it has been sent.
const OTP_TTL_SECONDS = Math.min(600, Math.max(180, Number(process.env.OTP_TTL_SECONDS) || 300));
const MAX_ATTEMPTS = 5;

function key(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  return `otp:${digest}`;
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
