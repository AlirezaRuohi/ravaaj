import { redis } from "@/lib/redis";

const DAY_SECONDS = 24 * 60 * 60;
const MONTH_SECONDS = 32 * DAY_SECONDS;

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

function utcDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function utcMonth(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

const RESERVE_SCRIPT = `
local amount = tonumber(ARGV[1])
for i = 1, #KEYS do
  local limit = tonumber(ARGV[1 + i])
  local ttl = tonumber(ARGV[1 + #KEYS + i])
  local current = tonumber(redis.call('GET', KEYS[i]) or '0')
  if current + amount > limit then
    return {0, i, current, limit}
  end
end
for i = 1, #KEYS do
  local next = redis.call('INCRBY', KEYS[i], amount)
  if next == amount then
    redis.call('EXPIRE', KEYS[i], tonumber(ARGV[1 + #KEYS + i]))
  end
end
return {1, 0, 0, 0}
`;

const RELEASE_SCRIPT = `
local amount = tonumber(ARGV[1])
for i = 1, #KEYS do
  local current = tonumber(redis.call('GET', KEYS[i]) or '0')
  local next = current - amount
  if next <= 0 then redis.call('DEL', KEYS[i]) else redis.call('SET', KEYS[i], next, 'KEEPTTL') end
end
return 1
`;

export type MediaQuotaReservation = {
  keys: string[];
  bytes: number;
};

export async function reserveMediaUploadQuota(input: {
  userId: string;
  ipAddress: string;
  bytes: number;
}): Promise<
  | { ok: true; reservation: MediaQuotaReservation }
  | { ok: false; status: 429; message: string }
> {
  const bytes = Math.max(0, Math.floor(input.bytes));
  const keys = [
    `media-quota:user:day:${input.userId}:${utcDay()}`,
    `media-quota:user:month:${input.userId}:${utcMonth()}`,
    `media-quota:ip:day:${input.ipAddress}:${utcDay()}`,
  ];
  const limits = [DAILY_USER_BYTES, MONTHLY_USER_BYTES, DAILY_IP_BYTES];
  const ttls = [DAY_SECONDS * 2, MONTH_SECONDS, DAY_SECONDS * 2];
  const result = (await redis.eval(
    RESERVE_SCRIPT,
    keys.length,
    ...keys,
    String(bytes),
    ...limits.map(String),
    ...ttls.map(String),
  )) as number[];

  if (Number(result?.[0]) !== 1) {
    const bucket = Number(result?.[1]);
    const label =
      bucket === 2
        ? "سهمیه ماهانه رسانه"
        : bucket === 3
          ? "سهمیه روزانه این شبکه"
          : "سهمیه روزانه رسانه";
    return {
      ok: false,
      status: 429,
      message: `${label} تکمیل شده است. فایل‌های غیرضروری را حذف کن یا بعداً دوباره تلاش کن.`,
    };
  }

  return { ok: true, reservation: { keys, bytes } };
}

export async function releaseMediaUploadQuota(
  reservation: MediaQuotaReservation,
) {
  if (reservation.bytes <= 0 || reservation.keys.length === 0) return;
  await redis
    .eval(
      RELEASE_SCRIPT,
      reservation.keys.length,
      ...reservation.keys,
      String(reservation.bytes),
    )
    .catch(() => undefined);
}
