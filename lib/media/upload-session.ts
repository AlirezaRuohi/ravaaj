import crypto from "crypto";
import { redis } from "@/lib/redis";
import type { MediaQuotaReservation } from "@/lib/media/upload-quota";
import {
  commitMediaUploadQuota,
  isMediaUploadQuotaCommitted,
  releaseMediaUploadQuota,
  reserveMediaUploadQuota,
} from "@/lib/media/upload-quota";
import type { SecureMediaKind } from "@/lib/media/upload-policy";

const SESSION_TTL_SECONDS = 24 * 60 * 60;
const COMPLETED_TTL_SECONDS = 60 * 60;
const FINALIZE_LOCK_SECONDS = 10 * 60;
const CREATE_LOCK_SECONDS = 15;
const INDEX_KEY = "media-upload:incoming:index";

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

export type SecureUploadSession = {
  version: 1;
  id: string;
  userId: string;
  pathname: string;
  originalName: string;
  mimeType: string;
  expectedBytes: number;
  metadata: UploadMetadata;
  reservation: MediaQuotaReservation;
  status: "reserved" | "uploaded" | "finalizing" | "completed" | "aborted";
  createdAt: number;
  updatedAt: number;
  uploadedAt?: number;
  completedAt?: number;
  blob?: {
    pathname: string;
    url: string;
    contentType?: string;
  };
  result?: Record<string, unknown>;
};

function sessionKey(id: string) {
  return `media-upload:session:${id}`;
}

function finalizeLockKey(id: string) {
  return `media-upload:finalize-lock:${id}`;
}

function createLockKey(id: string) {
  return `media-upload:create-lock:${id}`;
}

function abortLockKey(id: string) {
  return `media-upload:abort-lock:${id}`;
}

function parseSession(value: string | null): SecureUploadSession | null {
  if (!value) return null;
  try {
    const session = JSON.parse(value) as SecureUploadSession;
    return session?.version === 1 ? session : null;
  } catch {
    return null;
  }
}

async function saveSession(session: SecureUploadSession, ttl = SESSION_TTL_SECONDS) {
  await redis.set(sessionKey(session.id), JSON.stringify(session), "EX", ttl);
}

async function waitForCreatedSession(id: string) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    const existing = await getUploadSession(id);
    if (existing) return existing;
  }
  return null;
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
    session.status !== "aborted"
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
  | { ok: false; status: number; message: string }
> {
  const existing = await getUploadSession(input.id);
  if (existing) {
    if (!sessionMatches(existing, input)) {
      return { ok: false, status: 409, message: "شناسه آپلود قبلاً استفاده شده است." };
    }
    if (existing.status !== "reserved") {
      return {
        ok: false,
        status: 409,
        message: "برای این شناسه قبلاً آپلود شروع یا تکمیل شده است.",
      };
    }
    return { ok: true, session: existing, reused: true };
  }

  const locked = await redis.set(
    createLockKey(input.id),
    "1",
    "EX",
    CREATE_LOCK_SECONDS,
    "NX",
  );
  if (locked !== "OK") {
    const created = await waitForCreatedSession(input.id);
    if (created && sessionMatches(created, input)) {
      return { ok: true, session: created, reused: true };
    }
    return {
      ok: false,
      status: 409,
      message: "درخواست هم‌زمان دیگری برای این فایل در حال پردازش است.",
    };
  }

  let reservation: MediaQuotaReservation | null = null;
  try {
    const quota = await reserveMediaUploadQuota({
      userId: input.userId,
      ipAddress: input.ipAddress,
      bytes: input.expectedBytes,
    });
    if (!quota.ok) return quota;
    reservation = quota.reservation;

    const now = Date.now();
    const session: SecureUploadSession = {
      version: 1,
      id: input.id,
      userId: input.userId,
      pathname: input.pathname,
      originalName: input.originalName,
      mimeType: input.mimeType,
      expectedBytes: input.expectedBytes,
      metadata: input.metadata,
      reservation,
      status: "reserved",
      createdAt: now,
      updatedAt: now,
    };
    await saveSession(session);
    await redis.zadd(INDEX_KEY, now, input.id);
    return { ok: true, session, reused: false };
  } catch (error) {
    await redis.del(sessionKey(input.id)).catch(() => undefined);
    await redis.zrem(INDEX_KEY, input.id).catch(() => undefined);
    if (reservation) await releaseMediaUploadQuota(reservation);
    throw error;
  } finally {
    await redis.del(createLockKey(input.id)).catch(() => undefined);
  }
}

export async function getUploadSession(id: string) {
  return parseSession(await redis.get(sessionKey(id)));
}

export async function markUploadSessionUploaded(input: {
  id: string;
  pathname: string;
  url: string;
  contentType?: string;
}) {
  const script = `
    local raw = redis.call('GET', KEYS[1])
    if not raw then return 0 end
    local session = cjson.decode(raw)
    if session.pathname ~= ARGV[1] then return 0 end
    if session.status == 'completed' or session.status == 'aborted' then return 1 end
    local now = tonumber(ARGV[2])
    if session.status ~= 'finalizing' then session.status = 'uploaded' end
    session.uploadedAt = now
    session.updatedAt = now
    session.blob = cjson.decode(ARGV[3])
    redis.call('SET', KEYS[1], cjson.encode(session), 'KEEPTTL')
    return 1
  `;
  const blob = JSON.stringify({
    pathname: input.pathname,
    url: input.url,
    ...(input.contentType ? { contentType: input.contentType } : {}),
  });
  const result = await redis.eval(
    script,
    1,
    sessionKey(input.id),
    input.pathname,
    String(Date.now()),
    blob,
  );
  return Number(result) === 1;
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

export async function markUploadSessionFinalizing(id: string) {
  const script = `
    local raw = redis.call('GET', KEYS[1])
    if not raw then return 0 end
    local session = cjson.decode(raw)
    if session.status == 'completed' or session.status == 'aborted' then return 0 end
    session.status = 'finalizing'
    session.updatedAt = tonumber(ARGV[1])
    redis.call('SET', KEYS[1], cjson.encode(session), 'KEEPTTL')
    return 1
  `;
  await redis.eval(script, 1, sessionKey(id), String(Date.now()));
  return getUploadSession(id);
}

export async function completeUploadSession(input: {
  id: string;
  actualBytes: number;
  result: Record<string, unknown>;
}) {
  const session = await getUploadSession(input.id);
  if (!session) return false;
  if (session.status === "completed") return true;
  if (session.status === "aborted") return false;

  const committed = await commitMediaUploadQuota(
    session.reservation,
    input.actualBytes,
    { idempotencyKey: input.id },
  );
  if (!committed) return false;

  const now = Date.now();
  await saveSession(
    {
      ...session,
      status: "completed",
      completedAt: now,
      updatedAt: now,
      result: input.result,
    },
    COMPLETED_TTL_SECONDS,
  );
  await redis.zrem(INDEX_KEY, input.id);
  return true;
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

  const locked = await redis.set(
    abortLockKey(id),
    "1",
    "EX",
    60,
    "NX",
  );
  if (locked !== "OK") {
    if (ownsLifecycleLock) {
      await releaseUploadFinalizeLock(id, lifecycleLock);
    }
    return false;
  }
  try {
    const session = await getUploadSession(id);
    if (!session) {
      await redis.zrem(INDEX_KEY, id);
      return false;
    }
    if (session.status === "completed") return false;
    if (
      session.status !== "aborted" &&
      !(await isMediaUploadQuotaCommitted(id))
    ) {
      await releaseMediaUploadQuota(session.reservation);
    }
    await redis.del(sessionKey(id));
    await redis.zrem(INDEX_KEY, id);
    return true;
  } finally {
    await redis.del(abortLockKey(id)).catch(() => undefined);
    if (ownsLifecycleLock && lifecycleLock) {
      await releaseUploadFinalizeLock(id, lifecycleLock);
    }
  }
}

export async function listStaleUploadSessionIds(cutoffTimestamp: number, limit = 500) {
  return redis.zrangebyscore(INDEX_KEY, 0, cutoffTimestamp, "LIMIT", 0, limit);
}
