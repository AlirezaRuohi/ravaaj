import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

const TTL_SECONDS = 5 * 60;
const MAX_ATTEMPTS = 5;
export const ADMIN_MFA_RESEND_COOLDOWN_SECONDS = 60;

function key(challengeId: string) {
  return `adm_mfa:${challengeId}`;
}

function hash(challengeId: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${challengeId}:${code}`).digest("hex");
}

export async function createAdminMfaChallenge(adminId: string) {
  const challengeId = crypto.randomUUID();
  const code = String(crypto.randomInt(100000, 1000000));
  await redis.set(
    key(challengeId),
    JSON.stringify({
      adminId,
      codeHash: hash(challengeId, code),
      attempts: 0,
      issuedAt: Date.now(),
    }),
    "EX",
    TTL_SECONDS,
  );
  return {
    challengeId,
    code,
    expiresIn: TTL_SECONDS,
    resendIn: ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
  };
}

export async function refreshAdminMfaChallenge(challengeId: string) {
  const code = String(crypto.randomInt(100000, 1000000));
  const nextHash = hash(challengeId, code);
  const now = Date.now();
  const script = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 'expired', 0} end
local data = cjson.decode(raw)
local issuedAt = tonumber(data.issuedAt or 0)
local now = tonumber(ARGV[2])
local cooldown = tonumber(ARGV[3])
if issuedAt > 0 and now - issuedAt < cooldown * 1000 then
  local remaining = math.ceil((cooldown * 1000 - (now - issuedAt)) / 1000)
  return {0, 'cooldown', remaining}
end
data.codeHash = ARGV[1]
data.attempts = 0
data.issuedAt = now
redis.call('SET', KEYS[1], cjson.encode(data), 'EX', tonumber(ARGV[4]))
return {1, tostring(data.adminId), cooldown}
`;

  const result = (await redis.eval(
    script,
    1,
    key(challengeId),
    nextHash,
    String(now),
    String(ADMIN_MFA_RESEND_COOLDOWN_SECONDS),
    String(TTL_SECONDS),
  )) as [number, string, number | string];

  if (Number(result?.[0]) === 1) {
    return {
      ok: true as const,
      adminId: String(result[1]),
      code,
      expiresIn: TTL_SECONDS,
      resendIn: ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
    };
  }

  const reason = String(result?.[1] ?? "expired");
  const retryAfter = Math.max(1, Number(result?.[2]) || ADMIN_MFA_RESEND_COOLDOWN_SECONDS);
  return {
    ok: false as const,
    reason: reason === "cooldown" ? "cooldown" as const : "expired" as const,
    retryAfter,
    message:
      reason === "cooldown"
        ? `برای ارسال دوباره کد، ${retryAfter} ثانیه صبر کنید.`
        : "کد دومرحله‌ای منقضی شده است. دوباره وارد شوید.",
  };
}

export async function deleteAdminMfaChallenge(challengeId: string) {
  await redis.del(key(challengeId));
}

export async function verifyAdminMfaChallenge(challengeId: string, code: string) {
  const expectedHash = hash(challengeId, code);
  const script = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 'expired'} end
local data = cjson.decode(raw)
local attempts = tonumber(data.attempts or 0)
local maxAttempts = tonumber(ARGV[2])
if attempts >= maxAttempts then
  redis.call('DEL', KEYS[1])
  return {0, 'locked'}
end
if tostring(data.codeHash) ~= ARGV[1] then
  attempts = attempts + 1
  if attempts >= maxAttempts then
    redis.call('DEL', KEYS[1])
    return {0, 'locked'}
  end
  data.attempts = attempts
  local ttl = redis.call('TTL', KEYS[1])
  if ttl <= 0 then ttl = tonumber(ARGV[3]) end
  redis.call('SET', KEYS[1], cjson.encode(data), 'EX', ttl)
  return {0, 'invalid'}
end
redis.call('DEL', KEYS[1])
return {1, tostring(data.adminId)}
`;
  const result = (await redis.eval(
    script,
    1,
    key(challengeId),
    expectedHash,
    String(MAX_ATTEMPTS),
    String(TTL_SECONDS),
  )) as [number, string];
  if (Number(result?.[0]) === 1) {
    return { ok: true as const, adminId: String(result[1]) };
  }
  const reason = String(result?.[1] ?? "expired");
  return {
    ok: false as const,
    message:
      reason === "locked"
        ? "تعداد تلاش‌ها زیاد شد؛ دوباره وارد شوید."
        : reason === "invalid"
          ? "کد دومرحله‌ای صحیح نیست."
          : "کد دومرحله‌ای منقضی شده است.",
  };
}
