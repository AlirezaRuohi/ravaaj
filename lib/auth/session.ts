import crypto from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";

// User sessions are stored in Redis; the cookie only carries an opaque id.
export const USER_SESSION_COOKIE = "ravaj_session";
const TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function key(id: string) {
  return `sess:${id}`;
}

function userSessionsKey(userId: string) {
  return `user-sessions:${userId}`;
}

function userSessionVersionKey(userId: string) {
  return `user-session-version:${userId}`;
}

const ACTIVE_USER_STATUSES = new Set(["active"]);

async function forgetSession(sessionId: string, userId?: string | null) {
  const pipeline = redis.pipeline().del(key(sessionId));
  if (userId) pipeline.srem(userSessionsKey(userId), sessionId);
  await pipeline.exec();
}

export async function createSession(userId: string) {
  const id = crypto.randomBytes(24).toString("hex");
  const sessionVersion = (await redis.get(userSessionVersionKey(userId))) ?? "0";
  const pipeline = redis
    .pipeline()
    .set(key(id), JSON.stringify({ userId, sessionVersion }), "EX", TTL_SECONDS)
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
  return id;
}

async function resolveSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;
  if (!id) return null;
  const raw = await redis.get(key(id));
  if (!raw) return null;
  let storedUserId = "";
  let storedSessionVersion = "0";
  try {
    const parsed = JSON.parse(raw) as { userId?: string; sessionVersion?: string | number };
    storedUserId = parsed.userId ?? "";
    storedSessionVersion = String(parsed.sessionVersion ?? "0");
  } catch {
    await forgetSession(id);
    store.delete(USER_SESSION_COOKIE);
    return null;
  }
  if (!storedUserId) {
    await forgetSession(id);
    store.delete(USER_SESSION_COOKIE);
    return null;
  }

  const currentSessionVersion = (await redis.get(userSessionVersionKey(storedUserId))) ?? "0";
  if (storedSessionVersion !== currentSessionVersion) {
    await forgetSession(id, storedUserId);
    store.delete(USER_SESSION_COOKIE);
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: storedUserId },
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!user || !ACTIVE_USER_STATUSES.has(user.status) || user.mergedIntoUserId) {
    await forgetSession(id, storedUserId);
    store.delete(USER_SESSION_COOKIE);
    return null;
  }
  return user.id;
}


// React cache is request-scoped for server rendering, preventing repeated Redis
// and database session lookups when several server components ask for the user.
export const getSessionUserId = cache(resolveSessionUserId);

export async function getCurrentUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}

export async function destroySession() {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;
  if (id) {
    const raw = await redis.get(key(id));
    let userId: string | null = null;
    try {
      userId = raw ? (JSON.parse(raw) as { userId?: string }).userId ?? null : null;
    } catch {
      userId = null;
    }
    await forgetSession(id, userId);
  }
  store.delete(USER_SESSION_COOKIE);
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
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { userId?: string };
        if (parsed.userId === userId) {
          pipeline.set(
            key(exceptSessionId),
            JSON.stringify({ ...parsed, sessionVersion: String(nextVersion) }),
            "EX",
            TTL_SECONDS,
          );
          pipeline.sadd(userSessionsKey(userId), exceptSessionId);
          pipeline.expire(userSessionsKey(userId), TTL_SECONDS);
        }
      } catch {
        pipeline.del(key(exceptSessionId));
      }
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
