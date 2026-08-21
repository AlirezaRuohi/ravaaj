import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { UserAccessBlockedError } from "@/lib/auth/users";
import { revokeOtherUserSessions, revokeUserSessions } from "@/lib/auth/session";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";

export { USER_PASSWORD_MAX_LENGTH, USER_PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
const BCRYPT_ROUNDS = 12;

export type PasswordValidationResult =
  | { ok: true; password: string }
  | { ok: false; message: string };

export function validateUserPassword(value: unknown): PasswordValidationResult {
  return validatePasswordPolicy(value);
}

export async function setUserPassword(userId: string, rawPassword: unknown) {
  const validation = validateUserPassword(rawPassword);
  if (!validation.ok) return validation;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!user) return { ok: false as const, message: "کاربر پیدا نشد." };
  if (user.mergedIntoUserId) return { ok: false as const, message: "برای حساب ادغام‌شده امکان تعیین رمز وجود ندارد." };

  const passwordHash = await bcrypt.hash(validation.password, BCRYPT_ROUNDS);
  const changedAt = new Date();
  await prisma.userPasswordCredential.upsert({
    where: { userId },
    create: { userId, passwordHash, changedAt },
    update: { passwordHash, changedAt },
  });

  await revokeUserSessions(userId).catch(() => undefined);
  return { ok: true as const, changedAt };
}

export async function changeUserPassword(userId: string, rawPassword: unknown) {
  const validation = validateUserPassword(rawPassword);
  if (!validation.ok) return validation;

  const changedAt = new Date();
  const passwordHash = await bcrypt.hash(validation.password, BCRYPT_ROUNDS);
  await prisma.$transaction(async (tx) => {
    const current = await tx.userPasswordCredential.findUnique({
      where: { userId },
      select: { passwordHash: true },
    });
    if (!current) throw new Error("PASSWORD_CREDENTIAL_NOT_FOUND");

    const recent = await tx.passwordHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { passwordHash: true },
    });
    const reused = (await Promise.all([current.passwordHash, ...recent.map((entry) => entry.passwordHash)].map((hash) => bcrypt.compare(validation.password, hash)))).some(Boolean);
    if (reused) throw new Error("PASSWORD_RECENTLY_USED");

    await tx.passwordHistory.create({
      data: { userId, passwordHash: current.passwordHash, source: "user_change" },
    });
    await tx.userPasswordCredential.update({
      where: { userId },
      data: { passwordHash, mustChangePassword: false, temporaryExpiresAt: null, changedAt },
    });
  });
  await revokeOtherUserSessions(userId).catch(() => undefined);
  return { ok: true as const, changedAt };
}

export async function authenticateUserPassword(input: {
  identifier: unknown;
  channel?: unknown;
  password: unknown;
}) {
  const identity = validateAuthIdentity(input.identifier, input.channel);
  if (!identity.ok) return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  if (typeof input.password !== "string" || !input.password) {
    return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  }

  const user = identity.phone
    ? await prisma.user.findUnique({
        where: { phone: identity.phone },
        select: {
          id: true,
          phone: true,
          email: true,
          profileCompleted: true,
          status: true,
          mergedIntoUserId: true,
          passwordCredential: { select: { passwordHash: true, mustChangePassword: true, temporaryExpiresAt: true } },
        },
      })
    : await prisma.user.findUnique({
        where: { email: identity.email! },
        select: {
          id: true,
          phone: true,
          email: true,
          profileCompleted: true,
          status: true,
          mergedIntoUserId: true,
          passwordCredential: { select: { passwordHash: true, mustChangePassword: true, temporaryExpiresAt: true } },
        },
      });

  const passwordHash = user?.passwordCredential?.passwordHash;
  if (!user || !passwordHash) {
    return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  }

  const matched = await bcrypt.compare(input.password.normalize("NFKC"), passwordHash);
  if (!matched) return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  if (user.passwordCredential?.temporaryExpiresAt && user.passwordCredential.temporaryExpiresAt.getTime() <= Date.now()) {
    return { ok: false as const, message: "رمز موقت منقضی شده است. برای دریافت رمز جدید با پشتیبانی تماس بگیرید." };
  }
  if (user.status !== "active" || user.mergedIntoUserId) {
    throw new UserAccessBlockedError(user.status);
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return {
    ok: true as const,
    user: {
      id: user.id,
      phone: user.phone,
      email: user.email,
      profileCompleted: user.profileCompleted,
      mustChangePassword: Boolean(user.passwordCredential?.mustChangePassword),
    },
  };
}
