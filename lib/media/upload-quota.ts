import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const DAY_MS = 24 * 60 * 60_000;

function positiveLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function startOfUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function startOfUtcMonth(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function safeIpHash(value: string) {
  return crypto
    .createHash("sha256")
    .update(value || "unknown")
    .digest("hex");
}

const ACTIVE_STATUSES = ["reserved", "committed"] as const;

export type MediaQuotaReservation = {
  id: string;
  reservationKey: string;
  userId: string;
  ipHash: string;
  bytes: number;
};

export class MediaQuotaDeniedError extends Error {
  readonly status = 429 as const;

  constructor(message: string) {
    super(message);
    this.name = "MediaQuotaDeniedError";
  }
}

type QuotaTransaction = Pick<
  Prisma.TransactionClient,
  "mediaQuotaLedger" | "mediaRuntimeConfig" | "user"
>;

function reservationFrom(row: {
  id: string;
  reservationKey: string;
  userId: string;
  ipHash: string;
  reservedBytes: number;
}): MediaQuotaReservation {
  return {
    id: row.id,
    reservationKey: row.reservationKey,
    userId: row.userId,
    ipHash: row.ipHash,
    bytes: row.reservedBytes,
  };
}

export async function reserveMediaUploadQuotaInTransaction(
  tx: QuotaTransaction,
  input: {
    reservationKey: string;
    sessionId?: string;
    userId: string;
    ipAddress: string;
    bytes: number;
    now?: Date;
  },
) {
  const bytes = Math.max(0, Math.floor(input.bytes));
  if (!Number.isSafeInteger(bytes) || bytes <= 0) {
    throw new MediaQuotaDeniedError("فایل خالی یا اندازه اعلام‌شده نامعتبر است.");
  }
  const reservationKey = input.reservationKey.trim();
  const ipHash = safeIpHash(input.ipAddress);
  const existing = await tx.mediaQuotaLedger.findUnique({
    where: { reservationKey },
  });
  if (existing) {
    if (
      existing.userId !== input.userId ||
      existing.ipHash !== ipHash ||
      existing.reservedBytes !== bytes ||
      (input.sessionId && existing.sessionId !== input.sessionId)
    ) {
      throw new MediaQuotaDeniedError("شناسه رزرو سهمیه قبلاً برای فایل دیگری استفاده شده است.");
    }
    if (existing.status === "released") {
      throw new MediaQuotaDeniedError("رزرو این آپلود قبلاً آزاد شده است.");
    }
    return { reservation: reservationFrom(existing), reused: true };
  }

  const now = input.now ?? new Date();
  const dayStart = startOfUtcDay(now);
  const monthStart = startOfUtcMonth(now);
  const config = await tx.mediaRuntimeConfig.findUnique({
    where: { key: "uploads" },
  });
  if (config && !config.uploadsEnabled) {
    throw new MediaQuotaDeniedError("آپلود رسانه موقتاً توسط مدیریت غیرفعال شده است.");
  }

  const [
    userDay,
    userMonth,
    ipDay,
    systemDay,
    pendingUser,
    openUser,
    systemDayFiles,
    incomingBytes,
    user,
  ] = await Promise.all([
    tx.mediaQuotaLedger.aggregate({
      where: {
        userId: input.userId,
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: dayStart },
      },
      _sum: { reservedBytes: true },
    }),
    tx.mediaQuotaLedger.aggregate({
      where: {
        userId: input.userId,
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: monthStart },
      },
      _sum: { reservedBytes: true },
    }),
    tx.mediaQuotaLedger.aggregate({
      where: {
        ipHash,
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: dayStart },
      },
      _sum: { reservedBytes: true },
    }),
    tx.mediaQuotaLedger.aggregate({
      where: {
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: dayStart },
      },
      _sum: { reservedBytes: true },
    }),
    tx.mediaQuotaLedger.aggregate({
      where: { userId: input.userId, status: "reserved" },
      _sum: { reservedBytes: true },
    }),
    tx.mediaQuotaLedger.count({
      where: { userId: input.userId, status: "reserved" },
    }),
    tx.mediaQuotaLedger.count({
      where: {
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: dayStart },
      },
    }),
    tx.mediaQuotaLedger.aggregate({
      where: { status: "reserved" },
      _sum: { reservedBytes: true },
    }),
    tx.user.findUnique({
      where: { id: input.userId },
      select: { createdAt: true },
    }),
  ]);

  const limits = {
    dailyUser: positiveLimit(process.env.MEDIA_DAILY_USER_QUOTA_BYTES, 200 * 1024 * 1024),
    monthlyUser: positiveLimit(process.env.MEDIA_MONTHLY_USER_QUOTA_BYTES, 1024 * 1024 * 1024),
    dailyIp: positiveLimit(process.env.MEDIA_DAILY_IP_QUOTA_BYTES, 400 * 1024 * 1024),
    dailySystem: Math.min(
      positiveLimit(process.env.MEDIA_DAILY_SYSTEM_QUOTA_BYTES, 20 * 1024 * 1024 * 1024),
      Number(config?.dailySystemBytes ?? BigInt(Number.MAX_SAFE_INTEGER)),
    ),
    pendingUser: positiveLimit(process.env.MEDIA_PENDING_USER_QUOTA_BYTES, 200 * 1024 * 1024),
    openUser: positiveLimit(process.env.MEDIA_OPEN_UPLOADS_PER_USER, 3),
    dailyFiles: config?.dailySystemFiles ?? positiveLimit(process.env.MEDIA_DAILY_SYSTEM_FILE_LIMIT, 10_000),
    incomingBytes: Number(
      config?.privateIncomingMaxBytes ??
        BigInt(positiveLimit(process.env.MEDIA_PRIVATE_INCOMING_MAX_BYTES, 50 * 1024 * 1024 * 1024)),
    ),
    newAccountFiles:
      config?.newAccountDailyFiles ??
      positiveLimit(process.env.MEDIA_NEW_ACCOUNT_DAILY_FILE_LIMIT, 5),
  };

  const checks: Array<[number, number, string]> = [
    [userDay._sum.reservedBytes ?? 0, limits.dailyUser, "سهمیه روزانه رسانه"],
    [userMonth._sum.reservedBytes ?? 0, limits.monthlyUser, "سهمیه ماهانه رسانه"],
    [ipDay._sum.reservedBytes ?? 0, limits.dailyIp, "سهمیه روزانه این شبکه"],
    [systemDay._sum.reservedBytes ?? 0, limits.dailySystem, "سقف روزانه آپلود سامانه"],
    [pendingUser._sum.reservedBytes ?? 0, limits.pendingUser, "حجم آپلودهای باز"],
    [incomingBytes._sum.reservedBytes ?? 0, limits.incomingBytes, "سقف کل فضای قرنطینه"],
  ];
  for (const [current, limit, label] of checks) {
    if (current + bytes > limit) {
      throw new MediaQuotaDeniedError(
        `${label} تکمیل شده است. آپلودهای باز را کامل یا لغو کن و بعداً دوباره تلاش کن.`,
      );
    }
  }
  if (openUser >= limits.openUser) {
    throw new MediaQuotaDeniedError("تعداد آپلودهای هم‌زمان تکمیل شده است.");
  }
  if (systemDayFiles + 1 > limits.dailyFiles) {
    throw new MediaQuotaDeniedError("سقف تعداد فایل روزانه سامانه تکمیل شده است.");
  }
  const isNewAccount = Boolean(
    user && now.getTime() - user.createdAt.getTime() < 7 * DAY_MS,
  );
  if (isNewAccount) {
    const newAccountUploads = await tx.mediaQuotaLedger.count({
      where: {
        userId: input.userId,
        status: { in: [...ACTIVE_STATUSES] },
        createdAt: { gte: dayStart },
      },
    });
    if (newAccountUploads + 1 > limits.newAccountFiles) {
      throw new MediaQuotaDeniedError("سقف روزانه آپلود برای حساب تازه‌ساخته‌شده تکمیل شده است.");
    }
  }

  const row = await tx.mediaQuotaLedger.create({
    data: {
      reservationKey,
      sessionId: input.sessionId,
      userId: input.userId,
      ipHash,
      reservedBytes: bytes,
    },
  });
  return { reservation: reservationFrom(row), reused: false };
}

async function serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new Error("quota_transaction_retry_exhausted");
}

export async function reserveMediaUploadQuota(input: {
  userId: string;
  ipAddress: string;
  bytes: number;
  reservationKey?: string;
}): Promise<
  | { ok: true; reservation: MediaQuotaReservation; reused: boolean }
  | { ok: false; status: 400 | 429; message: string }
> {
  if (!Number.isSafeInteger(input.bytes) || input.bytes <= 0) {
    return { ok: false, status: 400, message: "فایل خالی یا اندازه اعلام‌شده نامعتبر است." };
  }
  try {
    const result = await serializable((tx) =>
      reserveMediaUploadQuotaInTransaction(tx, {
        ...input,
        reservationKey: input.reservationKey ?? crypto.randomUUID(),
      }),
    );
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof MediaQuotaDeniedError) {
      return { ok: false, status: error.status, message: error.message };
    }
    throw error;
  }
}

export async function releaseMediaUploadQuota(reservation: MediaQuotaReservation) {
  await prisma.mediaQuotaLedger.updateMany({
    where: {
      id: reservation.id,
      reservationKey: reservation.reservationKey,
      status: "reserved",
    },
    data: { status: "released", releasedAt: new Date() },
  });
}

export async function isMediaUploadQuotaCommitted(idempotencyKey: string) {
  return Boolean(
    await prisma.mediaQuotaLedger.findUnique({
      where: { reservationKey: idempotencyKey },
      select: { status: true },
    }).then((row) => row?.status === "committed"),
  );
}

export async function commitMediaUploadQuota(
  reservation: MediaQuotaReservation,
  actualBytes: number,
  options: { idempotencyKey?: string } = {},
) {
  const actual = Math.max(0, Math.floor(actualBytes));
  if (!Number.isSafeInteger(actual) || actual > reservation.bytes) return false;
  const expectedKey = options.idempotencyKey ?? reservation.reservationKey;
  const row = await prisma.mediaQuotaLedger.findUnique({
    where: { reservationKey: expectedKey },
  });
  if (!row || row.id !== reservation.id) return false;
  if (row.status === "committed") return row.committedBytes === actual;
  if (row.status !== "reserved") return false;
  const updated = await prisma.mediaQuotaLedger.updateMany({
    where: { id: row.id, status: "reserved" },
    data: {
      status: "committed",
      committedBytes: actual,
      committedAt: new Date(),
    },
  });
  return updated.count === 1;
}
