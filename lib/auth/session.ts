import crypto from "crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";
import { isUnclaimedProvisionalUser } from "@/lib/auth/provisional-access";
import { findUserPasswordCredential } from "@/lib/auth/user-password-compat";
import { clearConflictingAdminSession } from "@/lib/auth/session-isolation";
import {
  USER_SESSION_ABSOLUTE_SECONDS,
  USER_SESSION_COOKIE as USER_SESSION_COOKIE_NAME,
  USER_SESSION_IDLE_SECONDS,
  sessionDeadline,
} from "@/lib/auth/session-policy";

// User sessions are stored in Redis; the cookie only carries an opaque id.
export const USER_SESSION_COOKIE = USER_SESSION_COOKIE_NAME;
const TTL_SECONDS = USER_SESSION_ABSOLUTE_SECONDS;
const LAST_SEEN_WRITE_INTERVAL_MS = 60_000;

export type SessionMetadata = {
  userAgent?: string | null;
  ip?: string | null;
};

type StoredUserSession = {
  userId: string;
  sessionVersion: string;
  createdAt?: string;
  lastSeenAt?: string;
  expiresAt?: string;
  userAgent?: string;
  ip?: string;
};

export type UserSessionSummary = {
  id: string;
  current: boolean;
  kind: "desktop" | "mobile" | "tablet" | "unknown";
  browser: string;
  os: string;
  deviceLabel: string;
  createdAt: string | null;
};

function key(id: string) {
  return `sess:${id}`;
}

function userSessionsKey(userId: string) {
  return `user-sessions:${userId}`;
}

function userSessionVersionKey(userId: string) {
  return `user-session-version:${userId}`;
}

function publicSessionId(sessionId: string) {
  return crypto.createHash("sha256").update(`ravaj-session:${sessionId}`).digest("hex").slice(0, 24);
}

function parseStoredSession(raw: string | null): StoredUserSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredUserSession>;
    if (!parsed.userId) return null;
    return {
      userId: parsed.userId,
      sessionVersion: String(parsed.sessionVersion ?? "0"),
      createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : undefined,
      lastSeenAt: typeof parsed.lastSeenAt === "string" ? parsed.lastSeenAt : undefined,
      expiresAt: typeof parsed.expiresAt === "string" ? parsed.expiresAt : undefined,
      userAgent: typeof parsed.userAgent === "string" ? parsed.userAgent : undefined,
      ip: typeof parsed.ip === "string" ? parsed.ip : undefined,
    };
  } catch {
    return null;
  }
}

function describeUserAgent(userAgent: string | null | undefined) {
  const ua = userAgent ?? "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /CriOS\//.test(ua)
        ? "Chrome"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /FxiOS\//.test(ua)
            ? "Firefox"
            : /Firefox\//.test(ua)
              ? "Firefox"
              : /Safari\//.test(ua)
                ? "Safari"
                : "مرورگر ناشناس";

  const os = /Windows NT/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "سیستم ناشناس";

  const kind: UserSessionSummary["kind"] = /iPad|Tablet/.test(ua)
    ? "tablet"
    : /Mobile|iPhone|iPod|Android/.test(ua)
      ? "mobile"
      : ua
        ? "desktop"
        : "unknown";

  return {
    browser,
    os,
    kind,
    deviceLabel: ua ? `${browser} روی ${os}` : "دستگاه ناشناس",
  };
}

const ACTIVE_USER_STATUSES = new Set(["active"]);

async function forgetSession(sessionId: string, userId?: string | null) {
  const pipeline = redis.pipeline().del(key(sessionId));
  if (userId) pipeline.srem(userSessionsKey(userId), sessionId);
  await pipeline.exec();
}

export async function createSession(userId: string, metadata: SessionMetadata = {}) {
  if (await isUnclaimedProvisionalUser(userId)) throw new Error("UNCLAIMED_PROFILE_CANNOT_LOGIN");
  const id = crypto.randomBytes(24).toString("hex");
  const sessionVersion = (await redis.get(userSessionVersionKey(userId))) ?? "0";
  const now = new Date();
  const stored: StoredUserSession = {
    userId,
    sessionVersion: String(sessionVersion),
    createdAt: now.toISOString(),
    lastSeenAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + TTL_SECONDS * 1000).toISOString(),
    userAgent: metadata.userAgent?.trim() || undefined,
    ip: metadata.ip?.trim() || undefined,
  };
  const pipeline = redis
    .pipeline()
    .set(key(id), JSON.stringify(stored), "EX", TTL_SECONDS)
    .sadd(userSessionsKey(userId), id)
    .expire(userSessionsKey(userId), TTL_SECONDS);
  await pipeline.exec();

  const store = await cookies();
  store.set(USER_SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });
  await clearConflictingAdminSession();
  return id;
}

// Session reads can run in Server Components. Expired cookies must be cleared
// by a Route Handler, not by mutating cookies during the render.
async function resolveSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;
  if (!id) return null;
  const raw = await redis.get(key(id));
  const parsed = parseStoredSession(raw);
  if (!parsed) {
    await forgetSession(id);
    return null;
  }

  const now = Date.now();
  const createdAt = sessionDeadline(parsed.createdAt, now);
  const expiresAt = sessionDeadline(parsed.expiresAt, createdAt + TTL_SECONDS * 1000);
  const lastSeenAt = sessionDeadline(parsed.lastSeenAt, createdAt);
  const idleExpired = now - lastSeenAt > USER_SESSION_IDLE_SECONDS * 1000;
  if (now >= expiresAt || idleExpired) {
    await forgetSession(id, parsed.userId);
    return null;
  }

  const currentSessionVersion = (await redis.get(userSessionVersionKey(parsed.userId))) ?? "0";
  if (parsed.sessionVersion !== currentSessionVersion) {
    await forgetSession(id, parsed.userId);
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!user || !ACTIVE_USER_STATUSES.has(user.status) || user.mergedIntoUserId || await isUnclaimedProvisionalUser(user.id)) {
    await forgetSession(id, parsed.userId);
    return null;
  }

  const expectedViewer = (await headers()).get("x-ravaaj-dashboard-viewer");
  if (expectedViewer !== null && expectedViewer !== user.id) return null;

  if (now - lastSeenAt >= LAST_SEEN_WRITE_INTERVAL_MS) {
    const remainingSeconds = Math.max(1, Math.ceil((expiresAt - now) / 1000));
    await redis.set(
      key(id),
      JSON.stringify({
        ...parsed,
        createdAt: new Date(createdAt).toISOString(),
        lastSeenAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAt).toISOString(),
      }),
      "EX",
      remainingSeconds,
    );
  }
  return user.id;
}

// React cache is request-scoped for server rendering, preventing repeated Redis
// and database session lookups when several server components ask for the user.
export const getSessionUserId = cache(resolveSessionUserId);

export async function getCurrentUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      walletAccount: { select: { bonusBalance: true } },
    },
  });
  if (!user) return null;
  return {
    ...user,
    passwordCredential: await findUserPasswordCredential(userId),
  };
}

export async function destroySession() {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;

  // Logout must still complete in the browser when Redis is degraded. The
  // server-side key is best-effort cleanup and remains TTL-bounded.
  store.delete(USER_SESSION_COOKIE);
  if (!id) return;

  let userId: string | null = null;
  try {
    const raw = await redis.get(key(id));
    userId = parseStoredSession(raw)?.userId ?? null;
  } catch (error) {
    console.warn("User logout Redis lookup failed; cookie was still cleared", error instanceof Error ? error.message : String(error));
  }

  try {
    await forgetSession(id, userId);
  } catch (error) {
    console.warn("User logout Redis cleanup failed; cookie was still cleared", error instanceof Error ? error.message : String(error));
  }
}

export async function listUserSessions(
  userId: string,
  currentMetadata: SessionMetadata = {},
): Promise<UserSessionSummary[]> {
  const store = await cookies();
  const currentSessionId = store.get(USER_SESSION_COOKIE)?.value ?? null;
  const indexed = await redis.smembers(userSessionsKey(userId));
  const sessionIds = currentSessionId && !indexed.includes(currentSessionId)
    ? [currentSessionId, ...indexed]
    : indexed;
  if (!sessionIds.length) return [];

  const rows = await redis.mget(...sessionIds.map((sessionId) => key(sessionId)));
  const staleIds: string[] = [];
  const sessions: UserSessionSummary[] = [];

  rows.forEach((raw, index) => {
    const sessionId = sessionIds[index];
    const parsed = parseStoredSession(raw);
    if (!sessionId || !parsed || parsed.userId !== userId) {
      if (sessionId) staleIds.push(sessionId);
      return;
    }
    const current = sessionId === currentSessionId;
    const agent = parsed.userAgent || (current ? currentMetadata.userAgent?.trim() : "") || "";
    const description = describeUserAgent(agent);
    sessions.push({
      id: publicSessionId(sessionId),
      current,
      ...description,
      createdAt: parsed.createdAt ?? null,
    });
  });

  if (staleIds.length) {
    await redis.srem(userSessionsKey(userId), ...staleIds);
  }

  return sessions.sort((left, right) => {
    if (left.current !== right.current) return left.current ? -1 : 1;
    return (right.createdAt ?? "").localeCompare(left.createdAt ?? "");
  });
}

export async function revokeSelectedUserSessions(userId: string, publicIds: string[]) {
  const requested = new Set(publicIds.filter((value) => /^[a-f0-9]{24}$/i.test(value)));
  if (!requested.size) return 0;

  const store = await cookies();
  const currentSessionId = store.get(USER_SESSION_COOKIE)?.value ?? null;
  const indexed = await redis.smembers(userSessionsKey(userId));
  const idsToDelete = indexed.filter(
    (sessionId) => sessionId !== currentSessionId && requested.has(publicSessionId(sessionId)),
  );
  if (!idsToDelete.length) return 0;

  const pipeline = redis.pipeline();
  for (const sessionId of idsToDelete) pipeline.del(key(sessionId));
  pipeline.srem(userSessionsKey(userId), ...idsToDelete);
  await pipeline.exec();
  return idsToDelete.length;
}

export async function revokeUserSessions(userId: string, exceptSessionId?: string) {
  const indexed = await redis.smembers(userSessionsKey(userId));
  const idsToDelete = indexed.filter((sessionId) => sessionId !== exceptSessionId);
  const nextVersion = await redis.incr(userSessionVersionKey(userId));
  await redis.expire(userSessionVersionKey(userId), TTL_SECONDS * 2);

  const pipeline = redis.pipeline();
  for (const sessionId of idsToDelete) pipeline.del(key(sessionId));
  pipeline.del(userSessionsKey(userId));

  if (exceptSessionId) {
    const raw = await redis.get(key(exceptSessionId));
    const parsed = parseStoredSession(raw);
    if (parsed?.userId === userId) {
      pipeline.set(
        key(exceptSessionId),
        JSON.stringify({ ...parsed, sessionVersion: String(nextVersion) }),
        "EX",
        TTL_SECONDS,
      );
      pipeline.sadd(userSessionsKey(userId), exceptSessionId);
      pipeline.expire(userSessionsKey(userId), TTL_SECONDS);
    } else {
      pipeline.del(key(exceptSessionId));
    }
  }

  await pipeline.exec();
  return idsToDelete.length;
}

export async function revokeOtherUserSessions(userId: string) {
  const store = await cookies();
  const currentSessionId = store.get(USER_SESSION_COOKIE)?.value;
  return revokeUserSessions(userId, currentSessionId);
}
