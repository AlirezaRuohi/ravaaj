import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import {
  ADMIN_SESSION_COOKIE,
  USER_SESSION_COOKIE,
} from "@/lib/auth/session-policy";

function parseOwnerId(raw: string | null, field: "adminId" | "userId") {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return typeof value[field] === "string" ? value[field] as string : null;
  } catch {
    return null;
  }
}

/**
 * User and admin credentials must never coexist in the same browser context.
 * Clearing the opposite cookie is authoritative for the client; Redis cleanup
 * is best-effort so a dependency outage cannot prevent a successful login.
 */
export async function clearConflictingAdminSession() {
  const store = await cookies();
  const sessionId = store.get(ADMIN_SESSION_COOKIE)?.value;
  store.delete(ADMIN_SESSION_COOKIE);
  if (!sessionId) return;

  let adminId: string | null = null;
  try {
    adminId = parseOwnerId(await redis.get(`adm_sess:${sessionId}`), "adminId");
  } catch (error) {
    console.warn(
      "Admin session isolation lookup failed",
      error instanceof Error ? error.message : String(error),
    );
  }

  try {
    const pipeline = redis.pipeline().del(`adm_sess:${sessionId}`);
    if (adminId) pipeline.srem(`adm-sessions:${adminId}`, sessionId);
    await pipeline.exec();
  } catch (error) {
    console.warn(
      "Admin session isolation cleanup failed",
      error instanceof Error ? error.message : String(error),
    );
  }

  // Session history is auxiliary. Mark it revoked when available, but never
  // make the opposite-login transition depend on a schema/history write.
  await prisma.adminSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date(), revokedReason: "switched_to_user_session" },
    select: { id: true },
  }).catch(() => undefined);
}

export async function clearConflictingUserSession() {
  const store = await cookies();
  const sessionId = store.get(USER_SESSION_COOKIE)?.value;
  store.delete(USER_SESSION_COOKIE);
  if (!sessionId) return;

  let userId: string | null = null;
  try {
    userId = parseOwnerId(await redis.get(`sess:${sessionId}`), "userId");
  } catch (error) {
    console.warn(
      "User session isolation lookup failed",
      error instanceof Error ? error.message : String(error),
    );
  }

  try {
    const pipeline = redis.pipeline().del(`sess:${sessionId}`);
    if (userId) pipeline.srem(`user-sessions:${userId}`, sessionId);
    await pipeline.exec();
  } catch (error) {
    console.warn(
      "User session isolation cleanup failed",
      error instanceof Error ? error.message : String(error),
    );
  }
}
