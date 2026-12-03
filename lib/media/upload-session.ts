import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import {
  MediaQuotaDeniedError,
  reserveMediaUploadQuotaInTransaction,
  withSerializableUploadTransaction,
  type MediaQuotaReservation,
} from "@/lib/media/upload-quota";
import type { SecureMediaKind } from "@/lib/media/upload-policy";
import { recordMediaMetric } from "@/lib/media/metrics";

export const UPLOAD_SESSION_TTL_MS = 24 * 60 * 60_000;
const FINALIZE_LOCK_SECONDS = 10 * 60;
const CREATE_LOCK_SECONDS = 15;

export type UploadMetadata = {
  kind: SecureMediaKind;
  usage: string;
  entityType: string;
  entityId: string;
  title: string;
  altText: string;
  caption: string;
  tags: string;
};

export type UploadSessionStatus =
  | "reserved"
  | "uploading"
  | "uploaded"
  | "queued"
  | "processing"
  | "completed"
  | "rejected"
  | "failed";

export type SecureUploadSession = {
  version: 2;
  id: string;
  userId: string;
  pathname: string;
  originalName: string;
  mimeType: string;
  expectedBytes: number;
  metadata: UploadMetadata;
  reservation: MediaQuotaReservation;
  status: UploadSessionStatus;
  createdAt: number;
  updatedAt: number;
  uploadedAt?: number;
  completedAt?: number;
  queuedAt?: number;
  processingAt?: number;
  blob?: {
    pathname: string;
    url: string;
    contentType?: string;
  };
  result?: Record<string, unknown>;
  error?: { code?: string; message?: string };
};

function finalizeLockKey(id: string) {
  return `media-upload:finalize-lock:${id}`;
}

function createLockKey(id: string) {
  return `media-upload:create-lock:${id}`;
}

function metadata(value: Prisma.JsonValue): UploadMetadata {
  const data =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const text = (item: unknown) => (typeof item === "string" ? item : "");
  return {
    kind: text(data.kind) === "video" ? "video" : "image",
    usage: text(data.usage),
    entityType: text(data.entityType),
    entityId: text(data.entityId),
    title: text(data.title),
    altText: text(data.altText),
    caption: text(data.caption),
    tags: text(data.tags),
  };
}

function record(value: Prisma.JsonValue | null): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

type SessionWithLedger = Prisma.MediaUploadSessionGetPayload<{
  include: { quotaLedger: true };
}>;

function toSession(row: SessionWithLedger): SecureUploadSession | null {
  if (!row.quotaLedger) return null;
  const status = row.status as UploadSessionStatus;
  return {
    version: 2,
    id: row.id,
    userId: row.userId,
    pathname: row.pathname,
    originalName: row.originalName,
    mimeType: row.mimeType,
    expectedBytes: row.expectedBytes,
    metadata: metadata(row.metadata),
    reservation: {
      id: row.quotaLedger.id,
      reservationKey: row.quotaLedger.reservationKey,
      userId: row.quotaLedger.userId,
      ipHash: row.quotaLedger.ipHash,
      bytes: row.quotaLedger.reservedBytes,
    },
    status,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    ...(row.uploadedAt ? { uploadedAt: row.uploadedAt.getTime() } : {}),
    ...(row.queuedAt ? { queuedAt: row.queuedAt.getTime() } : {}),
    ...(row.processingAt ? { processingAt: row.processingAt.getTime() } : {}),
    ...(row.completedAt ? { completedAt: row.completedAt.getTime() } : {}),
    ...(row.blobUrl
      ? {
          blob: {
            pathname: row.pathname,
            url: row.blobUrl,
            ...(row.blobContentType
              ? { contentType: row.blobContentType }
              : {}),
          },
        }
      : {}),
    ...(record(row.result) ? { result: record(row.result) } : {}),
    ...(row.errorCode || row.errorMessage
      ? {
          error: {
            ...(row.errorCode ? { code: row.errorCode } : {}),
            ...(row.errorMessage ? { message: row.errorMessage } : {}),
          },
        }
      : {}),
  };
}

async function rowById(
  client: Pick<Prisma.TransactionClient, "mediaUploadSession"> | typeof prisma,
  id: string,
) {
  return client.mediaUploadSession.findUnique({
    where: { id },
    include: { quotaLedger: true },
  });
}

function sessionMatches(
  session: SecureUploadSession,
  input: {
    userId: string;
    pathname: string;
    originalName: string;
    mimeType: string;
    expectedBytes: number;
    metadata: UploadMetadata;
  },
) {
  return (
    session.userId === input.userId &&
    session.pathname === input.pathname &&
    session.mimeType === input.mimeType &&
    session.expectedBytes === input.expectedBytes &&
    session.originalName === input.originalName &&
    JSON.stringify(session.metadata) === JSON.stringify(input.metadata) &&
    !["rejected", "failed"].includes(session.status)
  );
}

export async function createOrGetUploadSession(input: {
  id: string;
  userId: string;
  ipAddress: string;
  pathname: string;
  originalName: string;
  mimeType: string;
  expectedBytes: number;
  metadata: UploadMetadata;
}): Promise<
  | { ok: true; session: SecureUploadSession; reused: boolean }
  | { ok: false; status: number; message: string; code?: string }
> {
  const existing = await getUploadSession(input.id);
  if (existing) {
    if (!sessionMatches(existing, input)) {
      return { ok: false, status: 409, message: "شناسه آپلود قبلاً استفاده شده است." };
    }
    if (!["reserved", "uploading"].includes(existing.status)) {
      return {
        ok: false,
        status: 409,
        message: "برای این شناسه قبلاً آپلود شروع یا تکمیل شده است.",
      };
    }
    return { ok: true, session: existing, reused: true };
  }

  const createLockValue = crypto.randomUUID();
  const locked = await redis.set(
    createLockKey(input.id),
    createLockValue,
    "EX",
    CREATE_LOCK_SECONDS,
    "NX",
  );
  if (locked !== "OK") {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      const created = await getUploadSession(input.id);
      if (created && sessionMatches(created, input)) {
        return { ok: true, session: created, reused: true };
      }
    }
    return {
      ok: false,
      status: 409,
      message: "درخواست هم‌زمان دیگری برای این فایل در حال پردازش است.",
    };
  }

  try {
    const result = await withSerializableUploadTransaction(
      async (tx) => {
        const concurrentRow = await rowById(tx, input.id);
        const concurrent = concurrentRow ? toSession(concurrentRow) : null;
        if (concurrent) {
          if (!sessionMatches(concurrent, input)) {
            throw new MediaQuotaDeniedError("شناسه آپلود قبلاً استفاده شده است.");
          }
          return { session: concurrent, reused: true };
        }
        const now = new Date();
        await tx.mediaUploadSession.create({
          data: {
            id: input.id,
            userId: input.userId,
            pathname: input.pathname,
            originalName: input.originalName,
            mimeType: input.mimeType,
            expectedBytes: input.expectedBytes,
            metadata: input.metadata as unknown as Prisma.InputJsonValue,
            status: "reserved",
            expiresAt: new Date(now.getTime() + UPLOAD_SESSION_TTL_MS),
          },
        });
        await reserveMediaUploadQuotaInTransaction(tx, {
          reservationKey: input.id,
          sessionId: input.id,
          userId: input.userId,
          ipAddress: input.ipAddress,
          bytes: input.expectedBytes,
          now,
        });
        const created = await rowById(tx, input.id);
        const session = created ? toSession(created) : null;
        if (!session) throw new Error("upload_session_create_failed");
        return { session, reused: false };
      },
    );
    if (!result.reused) {
      await recordMediaMetric({
        name: "upload_session_created",
        userId: input.userId,
        ipAddress: input.ipAddress,
        sessionId: input.id,
      });
    }
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof MediaQuotaDeniedError) {
      await recordMediaMetric({
        name: "quota_denied",
        userId: input.userId,
        ipAddress: input.ipAddress,
        sessionId: input.id,
        metadata: { reason: error.message },
      });
      return { ok: false, status: error.status, message: error.message, code: error.code };
    }
    throw error;
  } finally {
    const releaseScript = `
      if redis.call('GET', KEYS[1]) == ARGV[1] then
        return redis.call('DEL', KEYS[1])
      end
      return 0
    `;
    await redis
      .eval(releaseScript, 1, createLockKey(input.id), createLockValue)
      .catch(() => undefined);
  }
}

export async function getUploadSession(id: string) {
  const row = await rowById(prisma, id);
  return row ? toSession(row) : null;
}

export async function markUploadSessionUploading(id: string) {
  const updated = await prisma.mediaUploadSession.updateMany({
    where: { id, status: { in: ["reserved", "uploading"] } },
    data: { status: "uploading" },
  });
  return updated.count === 1;
}

export async function markUploadSessionUploaded(input: {
  id: string;
  pathname: string;
  url: string;
  contentType?: string;
}) {
  const updated = await prisma.mediaUploadSession.updateMany({
    where: {
      id: input.id,
      pathname: input.pathname,
      status: { in: ["reserved", "uploading", "uploaded"] },
    },
    data: {
      status: "uploaded",
      uploadedAt: new Date(),
      blobUrl: input.url,
      blobContentType: input.contentType,
      errorCode: null,
      errorMessage: null,
    },
  });
  if (updated.count) return true;
  const current = await prisma.mediaUploadSession.findUnique({
    where: { id: input.id },
    select: { pathname: true, status: true },
  });
  return Boolean(
    current &&
      current.pathname === input.pathname &&
      ["queued", "processing", "completed"].includes(current.status),
  );
}

export async function acquireUploadFinalizeLock(id: string) {
  const value = crypto.randomUUID();
  const result = await redis.set(
    finalizeLockKey(id),
    value,
    "EX",
    FINALIZE_LOCK_SECONDS,
    "NX",
  );
  return result === "OK" ? value : null;
}

export async function releaseUploadFinalizeLock(id: string, value: string) {
  const script = `
    if redis.call('GET', KEYS[1]) == ARGV[1] then
      return redis.call('DEL', KEYS[1])
    end
    return 0
  `;
  await redis.eval(script, 1, finalizeLockKey(id), value).catch(() => undefined);
}

export async function markUploadSessionQueued(id: string) {
  const updated = await prisma.mediaUploadSession.updateMany({
    where: {
      id,
      status: { in: ["uploaded", "queued"] },
    },
    data: {
      status: "queued",
      queuedAt: new Date(),
      errorCode: null,
      errorMessage: null,
    },
  });
  return updated.count === 1;
}

export async function markUploadSessionProcessing(id: string) {
  const updated = await prisma.mediaUploadSession.updateMany({
    where: { id, status: { in: ["queued", "processing"] } },
    data: { status: "processing", processingAt: new Date() },
  });
  return updated.count === 1;
}

export async function completeUploadSession(input: {
  id: string;
  actualBytes: number;
  result: Record<string, unknown>;
}) {
  const completed = await prisma.$transaction(
    async (tx) => {
      const session = await rowById(tx, input.id);
      if (!session?.quotaLedger) return false;
      if (session.status === "completed") return true;
      if (["rejected", "failed"].includes(session.status)) return false;
      if (
        !Number.isSafeInteger(input.actualBytes) ||
        input.actualBytes < 0 ||
        input.actualBytes > session.quotaLedger.reservedBytes
      ) {
        return false;
      }
      const quota = await tx.mediaQuotaLedger.updateMany({
        where: { id: session.quotaLedger.id, status: "reserved" },
        data: {
          status: "committed",
          committedBytes: input.actualBytes,
          committedAt: new Date(),
        },
      });
      if (!quota.count && session.quotaLedger.status !== "committed") return false;
      const completed = await tx.mediaUploadSession.updateMany({
        where: {
          id: input.id,
          status: { in: ["uploaded", "queued", "processing"] },
        },
        data: {
          status: "completed",
          completedAt: new Date(),
          result: input.result as Prisma.InputJsonValue,
          errorCode: null,
          errorMessage: null,
        },
      });
      return completed.count === 1;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (completed) {
    const session = await getUploadSession(input.id);
    await recordMediaMetric({
      name: "upload_completed",
      userId: session?.userId,
      sessionId: input.id,
      value: Math.max(1, input.actualBytes),
    });
  }
  return completed;
}

export async function rejectUploadSession(input: {
  id: string;
  code: string;
  message: string;
}) {
  return endUploadSession({ ...input, status: "rejected", releaseQuota: true });
}

export async function failUploadSession(input: {
  id: string;
  code: string;
  message: string;
}) {
  // A failed worker leaves the incoming Blob for inspection/retry/sweep, so
  // its quota stays reserved until deletion is confirmed.
  return endUploadSession({ ...input, status: "failed", releaseQuota: false });
}

async function endUploadSession(input: {
  id: string;
  status: "rejected" | "failed";
  code: string;
  message: string;
  releaseQuota: boolean;
}) {
  const ended = await prisma.$transaction(async (tx) => {
    const session = await rowById(tx, input.id);
    if (!session?.quotaLedger || session.status === "completed") return false;
    if (input.releaseQuota && session.quotaLedger.status === "reserved") {
      await tx.mediaQuotaLedger.update({
        where: { id: session.quotaLedger.id },
        data: { status: "released", releasedAt: new Date() },
      });
    }
    await tx.mediaUploadSession.update({
      where: { id: input.id },
      data: {
        status: input.status,
        errorCode: input.code.slice(0, 80),
        errorMessage: input.message.slice(0, 1000),
        ...(input.status === "rejected"
          ? { rejectedAt: new Date() }
          : { failedAt: new Date() }),
      },
    });
    return true;
  });
  if (ended) {
    const session = await getUploadSession(input.id);
    await recordMediaMetric({
      name: input.status === "rejected" ? "upload_rejected" : "processing_failed",
      userId: session?.userId,
      sessionId: input.id,
      metadata: { code: input.code },
    });
  }
  return ended;
}

export async function abortUploadSession(
  id: string,
  options: { lifecycleLock?: string } = {},
) {
  let lifecycleLock = options.lifecycleLock ?? null;
  let ownsLifecycleLock = false;
  if (!lifecycleLock) {
    lifecycleLock = await acquireUploadFinalizeLock(id);
    if (!lifecycleLock) return false;
    ownsLifecycleLock = true;
  }
  try {
    return await rejectUploadSession({
      id,
      code: "canceled_by_user",
      message: "آپلود توسط کاربر لغو شد.",
    });
  } finally {
    if (ownsLifecycleLock && lifecycleLock) {
      await releaseUploadFinalizeLock(id, lifecycleLock);
    }
  }
}

export async function listStaleUploadSessionIds(
  cutoffTimestamp: number,
  limit = 500,
) {
  const rows = await prisma.mediaUploadSession.findMany({
    where: {
      updatedAt: { lte: new Date(cutoffTimestamp) },
      status: { in: ["reserved", "uploading", "uploaded", "queued", "failed"] },
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: Math.min(Math.max(limit, 1), 2000),
  });
  return rows.map((row) => row.id);
}
