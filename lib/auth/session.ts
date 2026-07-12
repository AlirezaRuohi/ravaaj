import crypto from "crypto";
import { cookies } from "next/headers";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";
import { resolveMergedUserId } from "@/lib/auth/account-merge";

// User sessions are stored in Redis; the cookie only carries an opaque id.
export const USER_SESSION_COOKIE = "ravaj_session";
const TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function key(id: string) {
  return `sess:${id}`;
}

export async function createSession(userId: string) {
  const id = crypto.randomBytes(24).toString("hex");
  await redis.set(key(id), JSON.stringify({ userId }), "EX", TTL_SECONDS);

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

export async function getSessionUserId(): Promise<string | null> {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;
  if (!id) return null;
  const raw = await redis.get(key(id));
  if (!raw) return null;
  const storedUserId = (JSON.parse(raw) as { userId: string }).userId;
  return resolveMergedUserId(storedUserId);
}

export async function getCurrentUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}

export async function destroySession() {
  const store = await cookies();
  const id = store.get(USER_SESSION_COOKIE)?.value;
  if (id) await redis.del(key(id));
  store.delete(USER_SESSION_COOKIE);
}
