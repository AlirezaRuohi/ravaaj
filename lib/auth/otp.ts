import crypto from "crypto";
import { redis } from "@/lib/redis";

// OTP lives in Redis (ephemeral, TTL-based). The delivery channel never stores
// or logs the plaintext code after it has been sent.
const OTP_TTL_SECONDS = 90;
const MAX_ATTEMPTS = 5;

function key(identifier: string) {
  const digest = crypto.createHash("sha256").update(identifier).digest("hex");
  return `otp:${digest}`;
}

function hash(identifier: string, code: string) {
  const secret = process.env.SESSION_SECRET || "development-only-session-secret";
  return crypto.createHmac("sha256", secret).update(`${identifier}:${code}`).digest("hex");
}

export async function createOtp(identifier: string) {
  const code = String(crypto.randomInt(10000, 100000)); // random 5-digit
  await redis.set(
    key(identifier),
    JSON.stringify({ codeHash: hash(identifier, code), attempts: 0 }),
    "EX",
    OTP_TTL_SECONDS
  );
  return { code, expiresIn: OTP_TTL_SECONDS };
}

export async function verifyOtp(
  identifier: string,
  code: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const raw = await redis.get(key(identifier));
  if (!raw) {
    return { ok: false, message: "کد تایید پیدا نشد یا منقضی شده. لطفاً دوباره کد بگیر." };
  }

  const data = JSON.parse(raw) as { codeHash: string; attempts: number };

  if (data.attempts >= MAX_ATTEMPTS) {
    await redis.del(key(identifier));
    return { ok: false, message: "تعداد تلاش‌ها زیاد شد. لطفاً دوباره کد بگیر." };
  }

  if (data.codeHash !== hash(identifier, code)) {
    data.attempts += 1;
    const ttl = await redis.ttl(key(identifier));
    await redis.set(key(identifier), JSON.stringify(data), "EX", ttl > 0 ? ttl : OTP_TTL_SECONDS);
    return { ok: false, message: "کد واردشده درست نیست." };
  }

  await redis.del(key(identifier));
  return { ok: true };
}

export async function deleteOtp(identifier: string) {
  await redis.del(key(identifier));
}
