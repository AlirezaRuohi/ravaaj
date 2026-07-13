import crypto from "crypto";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

const TTL_SECONDS = 5 * 60;
const MAX_ATTEMPTS = 5;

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
    JSON.stringify({ adminId, codeHash: hash(challengeId, code), attempts: 0 }),
    "EX",
    TTL_SECONDS
  );
  return { challengeId, code, expiresIn: TTL_SECONDS };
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
