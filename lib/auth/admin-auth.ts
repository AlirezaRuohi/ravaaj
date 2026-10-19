import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { cache } from "react";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { ensureAdminAccountSchema, forgetAdminSchemaCapabilities, readAdminSchemaCapabilities } from "@/lib/auth/admin-schema";
import { clearConflictingUserSession } from "@/lib/auth/session-isolation";
import { deleteAdminCookieWhenWritable } from "@/lib/auth/admin-cookie-guard";
import {
  ADMIN_SESSION_ABSOLUTE_SECONDS,
  ADMIN_SESSION_COOKIE as ADMIN_SESSION_COOKIE_NAME,
  ADMIN_SESSION_IDLE_SECONDS,
  sessionDeadline,
} from "@/lib/auth/session-policy";
import {
  runAdminSessionSideEffects,
  type AdminSessionSideEffectStage,
} from "@/lib/auth/admin-session-side-effects";

// Admin login is separate from the user OTP flow: email + password, with its
// own Redis-backed session and its own cookie.
export const ADMIN_SESSION_COOKIE = ADMIN_SESSION_COOKIE_NAME;
const TTL_SECONDS = ADMIN_SESSION_ABSOLUTE_SECONDS;

export type AdminSession = {
  adminId: string;
  email: string;
  name?: string;
  role: string;
  permissions: string[];
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
  sessionId?: string;
  createdAt?: string;
  lastSeenAt?: string;
  expiresAt?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};
export type AdminSessionMetadata = { ipAddress?: string | null; userAgent?: string | null };

function key(id: string) {
  return `adm_sess:${id}`;
}

function adminSessionsIndexKey(adminId: string) {
  return `adm-sessions:${adminId}`;
}

const adminAuthSelect = {
  id: true,
  email: true,
  passwordHash: true,
  name: true,
  role: true,
  permissions: true,
  status: true,
  mfaEnabled: true,
  mustChangePassword: true,
  lastSeenAt: true,
} as const;

const legacyAdminAuthSelect = {
  id: true,
  email: true,
  passwordHash: true,
  name: true,
  role: true,
  permissions: true,
  status: true,
  mfaEnabled: true,
  lastSeenAt: true,
} as const;

export function isMissingFirstLoginColumn(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  // Must stay specific: a bare `code === "P2022"` check also matches the
  // missing `userId` column and used to send callers down the wrong fallback.
  return message.includes("mustChangePassword") && isDatabaseSchemaDriftError(error);
}

export function isMissingAdminLinkColumn(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return code === "P2022" && /admin_users|userId|adminAccount/i.test(message);
}

function isMissingAdminSessionTable(error: unknown) {
  return typeof error === "object" && error !== null &&
    (("code" in error && ["P2021", "P2022"].includes(String((error as { code?: unknown }).code ?? ""))) ||
      ("message" in error && /admin_sessions|AdminSession/i.test(String((error as { message?: unknown }).message))));
}

function adminSessionErrorDetails(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { message: String(error) };
  }
  const value = error as { code?: unknown; message?: unknown };
  return {
    ...(value.code === undefined ? {} : { code: String(value.code) }),
    message: value.message === undefined ? "unknown error" : String(value.message),
  };
}

function logAdminSessionSideEffectFailure(
  stage: AdminSessionSideEffectStage,
  adminId: string,
  error: unknown,
) {
  const expectedSchemaDrift = stage !== "admin_last_seen" && isMissingAdminSessionTable(error);
  const log = expectedSchemaDrift ? console.warn : console.error;
  log("Admin session auxiliary persistence failed", {
    stage,
    adminId,
    expectedSchemaDrift,
    ...adminSessionErrorDetails(error),
  });
}

async function cleanupCachedAdminSession(id: string, adminId: string) {
  const cleanup = await Promise.allSettled([
    redis.del(key(id)),
    redis.srem(adminSessionsIndexKey(adminId), id),
  ]);
  const cleanupError = cleanup.find((result) => result.status === "rejected");
  if (cleanupError?.status === "rejected") {
    console.error("Admin session cache cleanup failed", {
      stage: "redis_cleanup",
      adminId,
      ...adminSessionErrorDetails(cleanupError.reason),
    });
  }
}

export async function findAdminForAuth(where: { id: string } | { email: string }) {
  const capabilities = await readAdminSchemaCapabilities();
  if (!capabilities.firstLoginColumn) {
    const legacy = await prisma.adminUser.findUnique({ where, select: legacyAdminAuthSelect });
    return legacy ? { ...legacy, mustChangePassword: false } : null;
  }
  try {
    return await prisma.adminUser.findUnique({ where, select: adminAuthSelect });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    forgetAdminSchemaCapabilities();
    const legacy = await prisma.adminUser.findUnique({ where, select: legacyAdminAuthSelect });
    return legacy ? { ...legacy, mustChangePassword: false } : null;
  }
}

/** Keeps a rejected login diagnosable in the logs without exposing the address. */
function maskAdminEmail(email: string) {
  const [name = "", domain = ""] = email.split("@");
  if (!name || !domain) return "***";
  return `${name.slice(0, 2)}***@${domain}`;
}

export async function verifyAdminCredentials(email: string, password: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const admin = await findAdminForAuth({ email: normalizedEmail });
  // A rejected admin login answers one deliberately vague 401, which left the
  // three very different causes indistinguishable in production. The reason
  // belongs in the server log, never in the response.
  if (!admin) {
    console.warn("Admin login rejected", { reason: "account_not_found", email: maskAdminEmail(normalizedEmail) });
    return null;
  }
  if (admin.status !== "active") {
    console.warn("Admin login rejected", { reason: "account_not_active", adminId: admin.id, status: admin.status });
    return null;
  }

  // `validatePasswordPolicy` hashes the NFKC form of the submitted password, so
  // a password containing a character NFKC rewrites (a pasted non-breaking
  // space, a fullwidth or Arabic presentation form) could never be typed back:
  // login used to compare the raw string only. Both forms are accepted, which
  // also keeps hashes stored before that normalization existed valid.
  const candidates = password === password.normalize("NFKC") ? [password] : [password, password.normalize("NFKC")];
  for (const candidate of candidates) {
    if (await bcrypt.compare(candidate, admin.passwordHash)) return admin;
  }
  console.warn("Admin login rejected", { reason: "password_mismatch", adminId: admin.id });
  return null;
}

const ADMIN_STATUS_MESSAGES: Record<string, string> = {
  suspended: "دسترسی این حساب ادمین معلق شده است.",
  disabled: "این حساب ادمین غیرفعال شده است.",
  inactive: "این حساب ادمین غیرفعال شده است.",
  blocked: "دسترسی این حساب ادمین بسته شده است.",
  deleted: "این حساب ادمین حذف شده است.",
};

/** پیام کوتاه برای ادمینی که حسابش دیگر فعال نیست. */
export function adminStatusMessage(status: string) {
  return ADMIN_STATUS_MESSAGES[status] ?? "دسترسی این حساب ادمین فعال نیست.";
}

async function credentialMatchesHash(secret: string, hash: string) {
  const candidates = secret === secret.normalize("NFKC") ? [secret] : [secret, secret.normalize("NFKC")];
  for (const candidate of candidates) {
    if (await bcrypt.compare(candidate, hash)) return true;
  }
  return false;
}

/**
 * ورود ادمین را پیش از ارسال کد دوعاملی جمع‌بندی می‌کند: حساب
 * غیرفعال جدا برگردانده می‌شود تا کد فرستاده نشود و ادمین همان اول دلیل
 * را ببیند. وضعیت حساب فقط وقتی اعلام می‌شود که رمز درست باشد، پس
 * برای حدس‌زدن حساب‌های ادمین قابل سوءاستفاده نیست.
 */
export async function verifyAdminLogin(email: string, secret: string) {
  const admin = await verifyAdminCredentials(email, secret);
  if (admin) return { ok: true as const, admin };

  const existing = await findAdminForAuth({ email: email.toLowerCase().trim() });
  if (existing && existing.status !== "active" && (await credentialMatchesHash(secret, existing.passwordHash))) {
    return {
      ok: false as const,
      reason: "disabled" as const,
      status: existing.status,
      message: adminStatusMessage(existing.status),
    };
  }
  return { ok: false as const, reason: "invalid" as const };
}

export async function createAdminSession(admin: {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
}, metadata: AdminSessionMetadata = {}) {
  const id = crypto.randomBytes(24).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TTL_SECONDS * 1000);
  const session: AdminSession = {
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    permissions: admin.permissions,
    mustChangePassword: admin.mustChangePassword ?? false,
    mfaEnabled: admin.mfaEnabled ?? false,
    sessionId: id,
    createdAt: now.toISOString(),
    lastSeenAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    ipAddress: metadata.ipAddress?.slice(0, 128) ?? null,
    userAgent: metadata.userAgent?.slice(0, 1000) ?? null,
  };
  try {
    const cacheResults = await redis
      .pipeline()
      .set(key(id), JSON.stringify(session), "EX", TTL_SECONDS)
      .sadd(adminSessionsIndexKey(admin.id), id)
      .expire(adminSessionsIndexKey(admin.id), TTL_SECONDS)
      .exec();
    const commandError = cacheResults?.find(([error]) => error)?.[0];
    if (commandError) throw commandError;
  } catch (error) {
    await cleanupCachedAdminSession(id, admin.id);
    console.error("Admin session creation failed", {
      stage: "redis_write",
      adminId: admin.id,
      ...adminSessionErrorDetails(error),
    });
    throw error;
  }

  try {
    const store = await cookies();
    store.set(ADMIN_SESSION_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: TTL_SECONDS,
    });
    await clearConflictingUserSession();
  } catch (error) {
    await cleanupCachedAdminSession(id, admin.id);
    console.error("Admin session creation failed", {
      stage: "cookie_write",
      adminId: admin.id,
      ...adminSessionErrorDetails(error),
    });
    throw error;
  }

  await runAdminSessionSideEffects(
    [
      {
        stage: "history_create",
        run: () => prisma.adminSession.create({
          data: {
            id,
            adminId: admin.id,
            ipAddress: metadata.ipAddress?.slice(0, 128) ?? null,
            userAgent: metadata.userAgent?.slice(0, 1000) ?? null,
            createdAt: now,
            lastSeenAt: now,
            expiresAt,
          },
          select: { id: true },
        }),
      },
      {
        stage: "admin_last_seen",
        run: () => prisma.adminUser.update({
          where: { id: admin.id },
          data: { lastSeenAt: now },
          // Avoid reading newer AdminUser columns on a database that is still
          // completing a rolling migration.
          select: { id: true },
        }),
      },
    ],
    (stage, error) => logAdminSessionSideEffectFailure(stage, admin.id, error),
  );
  return admin;
}

export async function adminLogin(email: string, password: string) {
  const admin = await verifyAdminCredentials(email, password);
  if (!admin) return null;
  return createAdminSession(admin);
}

async function resolveAdminSession(allowPasswordChange: boolean): Promise<AdminSession | null> {
  const store = await cookies();
  const id = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!id) return null;
  const raw = await redis.get(key(id));
  if (!raw) {
    deleteAdminCookieWhenWritable(store, ADMIN_SESSION_COOKIE);
    return null;
  }

  let cached: AdminSession;
  try {
    cached = JSON.parse(raw) as AdminSession;
  } catch {
    await redis.del(key(id)).catch(() => undefined);
    deleteAdminCookieWhenWritable(store, ADMIN_SESSION_COOKIE);
    return null;
  }

  const now = Date.now();
  const createdAt = sessionDeadline(cached.createdAt, now);
  const expiresAt = sessionDeadline(cached.expiresAt, createdAt + TTL_SECONDS * 1000);
  const lastSeenAt = sessionDeadline(cached.lastSeenAt, createdAt);
  const absoluteExpired = now >= expiresAt;
  const idleExpired = now - lastSeenAt > ADMIN_SESSION_IDLE_SECONDS * 1000;
  if (absoluteExpired || idleExpired) {
    await cleanupCachedAdminSession(id, cached.adminId);
    deleteAdminCookieWhenWritable(store, ADMIN_SESSION_COOKIE);
    await prisma.adminSession.update({
      where: { id },
      data: {
        revokedAt: new Date(now),
        revokedReason: idleExpired ? "idle_timeout" : "absolute_timeout",
      },
      select: { id: true },
    }).catch(() => undefined);
    return null;
  }

  // RBAC must reflect the current DB state, not only the Redis snapshot.
  // If an admin is disabled or their role/permissions are changed, the next
  // request immediately sees the new access policy.
  const admin = await findAdminForAuth({ id: cached.adminId });
  if (!admin || admin.status !== "active") {
    await cleanupCachedAdminSession(id, cached.adminId);
    deleteAdminCookieWhenWritable(store, ADMIN_SESSION_COOKIE);
    return null;
  }

  const fresh: AdminSession = {
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    permissions: admin.permissions,
    mustChangePassword: admin.mustChangePassword,
    mfaEnabled: admin.mfaEnabled,
    sessionId: id,
    createdAt: cached.createdAt ?? new Date(createdAt).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
    ipAddress: cached.ipAddress ?? null,
    userAgent: cached.userAgent ?? null,
  };
  if (fresh.mustChangePassword && !allowPasswordChange) return null;

  // One refresh command is enough. The session index is created once alongside
  // the session and shares the same fixed expiry; re-SADD + EXPIRE on every
  // admin request was spending two extra Redis commands per page request.
  const remainingSeconds = Math.max(1, Math.ceil((expiresAt - now) / 1000));
  await redis.set(key(id), JSON.stringify(fresh), "EX", remainingSeconds);

  if (!cached.lastSeenAt || now - lastSeenAt > 60_000) {
    await runAdminSessionSideEffects(
      [{
        stage: "history_touch",
        run: () => prisma.adminSession.upsert({
          where: { id },
          create: {
            id,
            adminId: admin.id,
            ipAddress: fresh.ipAddress ?? null,
            userAgent: fresh.userAgent ?? null,
            createdAt: new Date(fresh.createdAt ?? now),
            lastSeenAt: new Date(now),
            expiresAt: new Date(fresh.expiresAt ?? expiresAt),
          },
          update: { lastSeenAt: new Date(now) },
          select: { id: true },
        }),
      }],
      (stage, error) => logAdminSessionSideEffectFailure(stage, admin.id, error),
    );
  }
  return fresh;
}

const getAdminSessionCached = cache((allowPasswordChange: boolean) =>
  resolveAdminSession(allowPasswordChange)
);

export async function getAdminSession(
  options: { allowPasswordChange?: boolean } = {},
): Promise<AdminSession | null> {
  return getAdminSessionCached(Boolean(options.allowPasswordChange));
}

export async function listAdminSessions(adminId: string) {
  const read = () => prisma.adminSession.findMany({ where: { adminId }, orderBy: { createdAt: "desc" }, take: 100 });
  try {
    return await read();
  } catch (error) {
    if (!isMissingAdminSessionTable(error)) throw error;
    // جدول تاریخچه در پایگاه‌داده‌ی عقب‌مانده وجود ندارد؛ یک بار با همان
    // SQL بی‌خطر ساخته می‌شود، نه اینکه هر بار خطای prisma در لاگ بیفتد.
    if (!(await ensureAdminAccountSchema())) return null;
    try {
      return await read();
    } catch (retryError) {
      if (isMissingAdminSessionTable(retryError)) return null;
      throw retryError;
    }
  }
}

export async function revokeAdminSession(sessionId: string, adminId: string, reason = "manual_revoke") {
  try {
    const target = await prisma.adminSession.findFirst({ where: { id: sessionId, adminId }, select: { id: true } });
    if (!target) return false;
    await redis.del(key(sessionId));
    await redis.srem(adminSessionsIndexKey(adminId), sessionId);
    await prisma.adminSession.update({ where: { id: sessionId }, data: { revokedAt: new Date(), revokedReason: reason } });
    return true;
  } catch (error) {
    if (isMissingAdminSessionTable(error)) return false;
    throw error;
  }
}

/** Revoke every Redis and database-backed session for an admin account. */
export async function revokeAllAdminSessions(adminId: string, reason = "password_changed") {
  const indexedIds = await redis.smembers(adminSessionsIndexKey(adminId));
  let databaseIds: string[] = [];
  try {
    const rows = await prisma.adminSession.findMany({
      where: { adminId, revokedAt: null },
      select: { id: true },
    });
    databaseIds = rows.map((row) => row.id);
  } catch (error) {
    if (!isMissingAdminSessionTable(error)) throw error;
  }

  const ids = Array.from(new Set([...indexedIds, ...databaseIds]));
  if (ids.length) await redis.del(...ids.map((id) => key(id)));
  await redis.del(adminSessionsIndexKey(adminId));

  try {
    await prisma.adminSession.updateMany({
      where: { adminId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  } catch (error) {
    if (!isMissingAdminSessionTable(error)) throw error;
  }
  return ids.length;
}

export async function getCurrentAdmin() {
  const session = await getAdminSession();
  if (!session) return null;
  return prisma.adminUser.findUnique({ where: { id: session.adminId } });
}

export async function adminLogout() {
  const store = await cookies();
  const id = store.get(ADMIN_SESSION_COOKIE)?.value;

  // Clearing the browser credential is the authoritative local logout action.
  // Redis can be temporarily unavailable (including provider quota exhaustion),
  // so remote cleanup must never trap an admin in a 500/retry loop.
  store.delete(ADMIN_SESSION_COOKIE);
  if (!id) return;

  let adminId: string | null = null;
  try {
    const raw = await redis.get(key(id));
    if (raw) {
      try {
        adminId = (JSON.parse(raw) as Partial<AdminSession>).adminId ?? null;
      } catch {
        adminId = null;
      }
    }
  } catch (error) {
    console.warn("Admin logout Redis lookup failed; cookie was still cleared", adminSessionErrorDetails(error));
  }

  const redisCleanup = [redis.del(key(id))];
  if (adminId) redisCleanup.push(redis.srem(adminSessionsIndexKey(adminId), id));
  const cleanupResults = await Promise.allSettled(redisCleanup);
  const cleanupFailure = cleanupResults.find((result) => result.status === "rejected");
  if (cleanupFailure?.status === "rejected") {
    console.warn("Admin logout Redis cleanup failed; cookie was still cleared", adminSessionErrorDetails(cleanupFailure.reason));
  }

  try {
    await prisma.adminSession.update({
      where: { id },
      data: { revokedAt: new Date(), revokedReason: "logout" },
    });
  } catch (error) {
    const missingRow = typeof error === "object" && error !== null && "code" in error
      && (error as { code?: string }).code === "P2025";
    if (!isMissingAdminSessionTable(error) && !missingRow) {
      console.warn("Admin logout history update failed; cookie was still cleared", adminSessionErrorDetails(error));
    }
  }
}
