import crypto from "crypto";
import { redis } from "@/lib/redis";

const TTL_SECONDS = 5 * 60;
const MAX_ATTEMPTS = 5;

function key(challengeId: string) {
  return `adm_mfa:${challengeId}`;
}

function hash(challengeId: string, code: string) {
  const secret = process.env.SESSION_SECRET || "development-only-session-secret";
  return crypto.createHmac("sha256", secret).update(`${challengeId}:${code}`).digest("hex");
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
  const raw = await redis.get(key(challengeId));
  if (!raw) return { ok: false as const, message: "کد دومرحله‌ای منقضی شده است." };

  const data = JSON.parse(raw) as { adminId: string; codeHash: string; attempts: number };
  if (data.attempts >= MAX_ATTEMPTS) {
    await redis.del(key(challengeId));
    return { ok: false as const, message: "تعداد تلاش‌ها زیاد شد؛ دوباره وارد شوید." };
  }

  if (data.codeHash !== hash(challengeId, code)) {
    data.attempts += 1;
    const ttl = await redis.ttl(key(challengeId));
    await redis.set(key(challengeId), JSON.stringify(data), "EX", ttl > 0 ? ttl : TTL_SECONDS);
    return { ok: false as const, message: "کد دومرحله‌ای صحیح نیست." };
  }

  await redis.del(key(challengeId));
  return { ok: true as const, adminId: data.adminId };
}
