import crypto from "crypto";
import { redis } from "@/lib/redis";

// OTP lives in Redis (ephemeral, TTL-based). No SMS yet — the code is returned
// to the client and shown on screen so the user can type it back.
const OTP_TTL_SECONDS = 90;
const MAX_ATTEMPTS = 5;

function key(phone: string) {
  return `otp:${phone}`;
}

function hash(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export async function createOtp(phone: string) {
  const code = String(crypto.randomInt(10000, 100000)); // random 5-digit
  await redis.set(
    key(phone),
    JSON.stringify({ codeHash: hash(code), attempts: 0 }),
    "EX",
    OTP_TTL_SECONDS
  );
  return { code, expiresIn: OTP_TTL_SECONDS };
}

export async function verifyOtp(
  phone: string,
  code: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const raw = await redis.get(key(phone));
  if (!raw) {
    return { ok: false, message: "کد تایید پیدا نشد یا منقضی شده. لطفاً دوباره کد بگیر." };
  }

  const data = JSON.parse(raw) as { codeHash: string; attempts: number };

  if (data.attempts >= MAX_ATTEMPTS) {
    await redis.del(key(phone));
    return { ok: false, message: "تعداد تلاش‌ها زیاد شد. لطفاً دوباره کد بگیر." };
  }

  if (data.codeHash !== hash(code)) {
    data.attempts += 1;
    const ttl = await redis.ttl(key(phone));
    await redis.set(key(phone), JSON.stringify(data), "EX", ttl > 0 ? ttl : OTP_TTL_SECONDS);
    return { ok: false, message: "کد واردشده درست نیست." };
  }

  await redis.del(key(phone));
  return { ok: true };
}
