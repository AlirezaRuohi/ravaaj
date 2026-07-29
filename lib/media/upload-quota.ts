import crypto from "crypto";
import { redis } from "@/lib/redis";

const DAY_SECONDS = 24 * 60 * 60;
const MONTH_SECONDS = 32 * DAY_SECONDS;
const PENDING_SECONDS = 2 * DAY_SECONDS;

function positiveLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

const DAILY_USER_BYTES = positiveLimit(
  process.env.MEDIA_DAILY_USER_QUOTA_BYTES,
  200 * 1024 * 1024,
);
const MONTHLY_USER_BYTES = positiveLimit(
  process.env.MEDIA_MONTHLY_USER_QUOTA_BYTES,
  1024 * 1024 * 1024,
);
const DAILY_IP_BYTES = positiveLimit(
  process.env.MEDIA_DAILY_IP_QUOTA_BYTES,
  400 * 1024 * 1024,
);
const DAILY_SYSTEM_BYTES = positiveLimit(
  process.env.MEDIA_DAILY_SYSTEM_QUOTA_BYTES,
  20 * 1024 * 1024 * 1024,
);
const PENDING_USER_BYTES = positiveLimit(
  process.env.MEDIA_PENDING_USER_QUOTA_BYTES,
  200 * 1024 * 1024,
);
const OPEN_USER_UPLOADS = positiveLimit(
  process.env.MEDIA_OPEN_UPLOADS_PER_USER,
  3,
);

function utcDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function utcMonth(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

function safeKeyPart(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 32);
}

const RESERVE_SCRIPT = `
local amount = tonumber(ARGV[1])
local byteKeyCount = 5
for i = 1, byteKeyCount do
  local limit = tonumber(ARGV[1 + i])
  local current = tonumber(redis.call('GET', KEYS[i]) or '0')
  if current + amount > limit then
    return {0, i, current, limit}
  end
end
local openLimit = tonumber(ARGV[12])
local openCurrent = tonumber(redis.call('GET', KEYS[6]) or '0')
if openCurrent + 1 > openLimit then
  return {0, 6, openCurrent, openLimit}
end
for i = 1, byteKeyCount do
  local next = redis.call('INCRBY', KEYS[i], amount)
  if next == amount then
    redis.call('EXPIRE', KEYS[i], tonumber(ARGV[6 + i]))
  end
end
local openNext = redis.call('INCR', KEYS[6])
if openNext == 1 then redis.call('EXPIRE', KEYS[6], tonumber(ARGV[13])) end
return {1, 0, 0, 0}
`;

const RELEASE_SCRIPT = `
local amount = tonumber(ARGV[1])
for i = 1, 5 do
  local current = tonumber(redis.call('GET', KEYS[i]) or '0')
  local next = current - amount
  if next <= 0 then
    redis.call('DEL', KEYS[i])
  else
    redis.call('SET', KEYS[i], next, 'KEEPTTL')
  end
end
local openCurrent = tonumber(redis.call('GET', KEYS[6]) or '0')
if openCurrent <= 1 then
  redis.call('DEL', KEYS[6])
else
  redis.call('DECR', KEYS[6])
end
return 1
`;

const COMMIT_SCRIPT = `
local expected = tonumber(ARGV[1])
local actual = tonumber(ARGV[2])
if #KEYS == 7 and redis.call('EXISTS', KEYS[7]) == 1 then return 2 end
if actual < 0 or actual > expected then return 0 end
local difference = expected - actual
for i = 1, 4 do
  if difference > 0 then
    local current = tonumber(redis.call('GET', KEYS[i]) or '0')
    local next = current - difference
    if next <= 0 then
      redis.call('DEL', KEYS[i])
    else
      redis.call('SET', KEYS[i], next, 'KEEPTTL')
    end
  end
end
local pendingCurrent = tonumber(redis.call('GET', KEYS[5]) or '0')
local pendingNext = pendingCurrent - expected
if pendingNext <= 0 then
  redis.call('DEL', KEYS[5])
else
  redis.call('SET', KEYS[5], pendingNext, 'KEEPTTL')
end
local openCurrent = tonumber(redis.call('GET', KEYS[6]) or '0')
if openCurrent <= 1 then
  redis.call('DEL', KEYS[6])
else
  redis.call('DECR', KEYS[6])
end
if #KEYS == 7 then
  redis.call('SET', KEYS[7], tostring(actual), 'EX', tonumber(ARGV[3]))
end
return 1
`;

export type MediaQuotaReservation = {
  keys: [string, string, string, string, string, string];
  bytes: number;
};

function quotaKeys(input: { userId: string; ipAddress: string }): MediaQuotaReservation["keys"] {
  const user = safeKeyPart(input.userId);
  const ip = safeKeyPart(input.ipAddress || "unknown");
  return [
    `media-quota:user:day:${user}:${utcDay()}`,
    `media-quota:user:month:${user}:${utcMonth()}`,
    `media-quota:ip:day:${ip}:${utcDay()}`,
    `media-quota:system:day:${utcDay()}`,
    `media-quota:user:pending:${user}`,
    `media-quota:user:open:${user}`,
  ];
}

export async function reserveMediaUploadQuota(input: {
  userId: string;
  ipAddress: string;
  bytes: number;
}): Promise<
  | { ok: true; reservation: MediaQuotaReservation }
  | { ok: false; status: 400 | 429; message: string }
> {
  const bytes = Math.max(0, Math.floor(input.bytes));
  if (bytes <= 0) {
    return { ok: false, status: 400, message: "فایل خالی یا اندازه اعلام‌شده نامعتبر است." };
  }
  const keys = quotaKeys(input);
  const limits = [
    DAILY_USER_BYTES,
    MONTHLY_USER_BYTES,
    DAILY_IP_BYTES,
    DAILY_SYSTEM_BYTES,
    PENDING_USER_BYTES,
  ];
  const ttls = [
    DAY_SECONDS * 2,
    MONTH_SECONDS,
    DAY_SECONDS * 2,
    DAY_SECONDS * 2,
    PENDING_SECONDS,
  ];

  const result = (await redis.eval(
    RESERVE_SCRIPT,
    keys.length,
    ...keys,
    String(bytes),
    ...limits.map(String),
    ...ttls.map(String),
    String(OPEN_USER_UPLOADS),
    String(PENDING_SECONDS),
  )) as Array<number | string>;

  if (Number(result?.[0]) !== 1) {
    const bucket = Number(result?.[1]);
    const label =
      bucket === 2
        ? "سهمیه ماهانه رسانه"
        : bucket === 3
          ? "سهمیه روزانه این شبکه"
          : bucket === 4
            ? "سقف روزانه آپلود سامانه"
            : bucket === 5
              ? "حجم آپلودهای رزروشده و تکمیل‌نشده"
              : bucket === 6
                ? "تعداد آپلودهای هم‌زمان"
                : "سهمیه روزانه رسانه";
    return {
      ok: false,
      status: 429,
      message: `${label} تکمیل شده است. آپلودهای باز را کامل یا لغو کن و بعداً دوباره تلاش کن.`,
    };
  }

  return { ok: true, reservation: { keys, bytes } };
}

export async function releaseMediaUploadQuota(
  reservation: MediaQuotaReservation,
) {
  if (reservation.keys.length !== 6) return;
  await redis
    .eval(
      RELEASE_SCRIPT,
      reservation.keys.length,
      ...reservation.keys,
      String(reservation.bytes),
    )
    .catch(() => undefined);
}

export function mediaQuotaCommitMarkerKey(idempotencyKey: string) {
  return `media-upload:quota-committed:${safeKeyPart(idempotencyKey)}`;
}

export async function isMediaUploadQuotaCommitted(idempotencyKey: string) {
  return Boolean(await redis.exists(mediaQuotaCommitMarkerKey(idempotencyKey)));
}

export async function commitMediaUploadQuota(
  reservation: MediaQuotaReservation,
  actualBytes: number,
  options: { idempotencyKey?: string } = {},
) {
  if (reservation.keys.length !== 6) return false;
  const actual = Math.max(0, Math.floor(actualBytes));
  if (actual > reservation.bytes) return false;
  const keys = options.idempotencyKey
    ? [...reservation.keys, mediaQuotaCommitMarkerKey(options.idempotencyKey)]
    : [...reservation.keys];
  const result = await redis.eval(
    COMMIT_SCRIPT,
    keys.length,
    ...keys,
    String(reservation.bytes),
    String(actual),
    String(PENDING_SECONDS),
  );
  return Number(result) === 1 || Number(result) === 2;
}
