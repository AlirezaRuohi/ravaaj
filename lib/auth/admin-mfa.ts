import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

const CODE_TTL_SECONDS = 5 * 60;
export const ADMIN_MFA_CHALLENGE_TTL_SECONDS = 15 * 60;
const MAX_ATTEMPTS = 5;
export const ADMIN_MFA_RESEND_COOLDOWN_SECONDS = 60;


const ADMIN_OTP_GMAIL_TEST_RUN_ID = "2026-10-07-copy-code-v1";

function adminOtpGmailTestKey() {
  return `adm_mfa:gmail_copy_test:${ADMIN_OTP_GMAIL_TEST_RUN_ID}`;
}

export async function claimAdminOtpGmailTestBatch() {
  const result = await redis.set(
    adminOtpGmailTestKey(),
    "1",
    "EX",
    24 * 60 * 60,
    "NX",
  );
  return result === "OK";
}

export async function releaseAdminOtpGmailTestBatch() {
  await redis.del(adminOtpGmailTestKey());
}

function key(challengeId: string) {
  return `adm_mfa:${challengeId}`;
}

function hash(challengeId: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${challengeId}:${code}`).digest("hex");
}

export async function createAdminMfaChallenge(adminId: string) {
  const challengeId = crypto.randomUUID();
  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  await redis.set(
    key(challengeId),
    JSON.stringify({
      adminId,
      codeHash: hash(challengeId, code),
      attempts: 0,
      issuedAt: now,
      codeExpiresAt: now + CODE_TTL_SECONDS * 1_000,
      challengeExpiresAt: now + ADMIN_MFA_CHALLENGE_TTL_SECONDS * 1_000,
    }),
    "EX",
    ADMIN_MFA_CHALLENGE_TTL_SECONDS,
  );
  return {
    challengeId,
    code,
    expiresIn: CODE_TTL_SECONDS,
    resendIn: ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
    challengeExpiresIn: ADMIN_MFA_CHALLENGE_TTL_SECONDS,
  };
}

export async function refreshAdminMfaChallenge(challengeId: string) {
  const code = String(crypto.randomInt(100000, 1000000));
  const nextHash = hash(challengeId, code);
  const now = Date.now();
  const script = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 'expired', 0, 0, 0} end
local data = cjson.decode(raw)
local issuedAt = tonumber(data.issuedAt or 0)
local now = tonumber(ARGV[2])
local cooldown = tonumber(ARGV[3])
local codeTtl = tonumber(ARGV[4])
local currentTtl = redis.call('TTL', KEYS[1])
local challengeExpiresAt = tonumber(data.challengeExpiresAt or 0)

if challengeExpiresAt <= 0 then
  if currentTtl <= 0 then return {0, 'expired', 0, 0, 0} end
  challengeExpiresAt = now + currentTtl * 1000
end

if now >= challengeExpiresAt then
  redis.call('DEL', KEYS[1])
  return {0, 'expired', 0, 0, 0}
end

if issuedAt > 0 and now - issuedAt < cooldown * 1000 then
  local remaining = math.ceil((cooldown * 1000 - (now - issuedAt)) / 1000)
  local challengeRemaining = math.max(1, math.ceil((challengeExpiresAt - now) / 1000))
  return {0, 'cooldown', remaining, 0, challengeRemaining}
end

local codeExpiresAt = math.min(now + codeTtl * 1000, challengeExpiresAt)
local codeExpiresIn = math.max(1, math.ceil((codeExpiresAt - now) / 1000))
local challengeRemaining = math.max(1, math.ceil((challengeExpiresAt - now) / 1000))

data.codeHash = ARGV[1]
data.attempts = 0
data.issuedAt = now
data.codeExpiresAt = codeExpiresAt
data.challengeExpiresAt = challengeExpiresAt
redis.call('SET', KEYS[1], cjson.encode(data), 'EX', challengeRemaining)
return {1, tostring(data.adminId), cooldown, codeExpiresIn, challengeRemaining}
`;

  const result = (await redis.eval(
    script,
    1,
    key(challengeId),
    nextHash,
    String(now),
    String(ADMIN_MFA_RESEND_COOLDOWN_SECONDS),
    String(CODE_TTL_SECONDS),
  )) as [number, string, number | string, number | string, number | string];

  if (Number(result?.[0]) === 1) {
    return {
      ok: true as const,
      adminId: String(result[1]),
      code,
      expiresIn: Math.max(1, Number(result[3]) || CODE_TTL_SECONDS),
      resendIn: ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
      challengeExpiresIn: Math.max(1, Number(result[4]) || ADMIN_MFA_CHALLENGE_TTL_SECONDS),
    };
  }

  const reason = String(result?.[1] ?? "expired");
  const retryAfter = Math.max(1, Number(result?.[2]) || ADMIN_MFA_RESEND_COOLDOWN_SECONDS);
  return {
    ok: false as const,
    reason: reason === "cooldown" ? "cooldown" as const : "expired" as const,
    retryAfter,
    challengeExpiresIn: Math.max(0, Number(result?.[4]) || 0),
    message:
      reason === "cooldown"
        ? `برای ارسال دوباره کد، ${retryAfter} ثانیه صبر کنید.`
        : "مهلت تأیید دومرحله‌ای تمام شده است. دوباره وارد شوید.",
  };
}

export async function deleteAdminMfaChallenge(challengeId: string) {
  await redis.del(key(challengeId));
}

export async function verifyAdminMfaChallenge(challengeId: string, code: string) {
  const expectedHash = hash(challengeId, code);
  const now = Date.now();
  const script = `
local raw = redis.call('GET', KEYS[1])
if not raw then return {0, 'expired'} end
local data = cjson.decode(raw)
local now = tonumber(ARGV[4])
local codeExpiresAt = tonumber(data.codeExpiresAt or 0)

if codeExpiresAt > 0 and now >= codeExpiresAt then
  return {0, 'expired'}
end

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
    String(ADMIN_MFA_CHALLENGE_TTL_SECONDS),
    String(now),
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
          : "کد دومرحله‌ای منقضی شده است. کد جدید دریافت کنید.",
  };
}
