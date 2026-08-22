import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";

// Admin login is separate from the user OTP flow: email + password, with its
// own Redis-backed session and its own cookie.
export const ADMIN_SESSION_COOKIE = "ravaj_admin_session";
const TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type AdminSession = { adminId: string; email: string; name?: string; role: string; permissions: string[]; mustChangePassword?: boolean };

function key(id: string) {
  return `adm_sess:${id}`;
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
  return typeof error === "object" && error !== null &&
    (("code" in error && (error as { code?: string }).code === "P2022") ||
      ("message" in error && String((error as { message?: unknown }).message).includes("mustChangePassword")));
}

export async function findAdminForAuth(where: { id: string } | { email: string }) {
  try {
    return await prisma.adminUser.findUnique({ where, select: adminAuthSelect });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    const legacy = await prisma.adminUser.findUnique({ where, select: legacyAdminAuthSelect });
    return legacy ? { ...legacy, mustChangePassword: false } : null;
  }
}

export async function verifyAdminCredentials(email: string, password: string) {
  const admin = await findAdminForAuth({ email: email.toLowerCase().trim() });
  if (!admin || admin.status !== "active") return null;

  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) return null;

  return admin;
}

export async function createAdminSession(admin: {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: string[];
  mustChangePassword?: boolean;
}) {
  const id = crypto.randomBytes(24).toString("hex");
  const session: AdminSession = {
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    permissions: admin.permissions,
    mustChangePassword: admin.mustChangePassword ?? false,
  };
  await redis.set(key(id), JSON.stringify(session), "EX", TTL_SECONDS);

  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
  });

  await prisma.adminUser.update({ where: { id: admin.id }, data: { lastSeenAt: new Date() } });
  return admin;
}

export async function adminLogin(email: string, password: string) {
  const admin = await verifyAdminCredentials(email, password);
  if (!admin) return null;
  return createAdminSession(admin);
}

export async function getAdminSession(options: { allowPasswordChange?: boolean } = {}): Promise<AdminSession | null> {
  const store = await cookies();
  const id = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!id) return null;
  const raw = await redis.get(key(id));
  if (!raw) return null;
  const cached = JSON.parse(raw) as AdminSession;

  // RBAC must reflect the current DB state, not only the Redis snapshot.
  // If an admin is disabled or their role/permissions are changed, the next
  // request immediately sees the new access policy.
  const admin = await findAdminForAuth({ id: cached.adminId });
  if (!admin || admin.status !== "active") {
    await redis.del(key(id));
    return null;
  }

  const fresh: AdminSession = {
    adminId: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    permissions: admin.permissions,
    mustChangePassword: admin.mustChangePassword,
  };
  if (fresh.mustChangePassword && !options.allowPasswordChange) return null;
  await redis.set(key(id), JSON.stringify(fresh), "EX", TTL_SECONDS);
  return fresh;
}

export async function getCurrentAdmin() {
  const session = await getAdminSession();
  if (!session) return null;
  return prisma.adminUser.findUnique({ where: { id: session.adminId } });
}

export async function adminLogout() {
  const store = await cookies();
  const id = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (id) await redis.del(key(id));
  store.delete(ADMIN_SESSION_COOKIE);
}
