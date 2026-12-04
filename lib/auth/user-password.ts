import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { isUnclaimedProvisionalUser } from "@/lib/auth/provisional-access";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { UserAccessBlockedError } from "@/lib/auth/users";
import { revokeOtherUserSessions, revokeUserSessions } from "@/lib/auth/session";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { findUserPasswordCredential } from "@/lib/auth/user-password-compat";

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
  if (await isUnclaimedProvisionalUser(userId)) return { ok: false as const, message: "این پروفایل هنوز تحویل داده نشده است." };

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

/** `P2002` on the credential table means the account already has a password. */
function isCredentialAlreadyPresent(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    && String((error as { code?: unknown }).code ?? "") === "P2002";
}

/**
 * First password for an account that only ever signed in with a one-time code.
 * `setUserPassword` cannot be reused here: it overwrites any existing hash and
 * revokes *every* session, which would sign the user out of the very settings
 * page they are using. This path only ever inserts, so a hijacked session can
 * never replace a password it does not know, and it keeps the caller signed in.
 */
export async function initializeUserPassword(userId: string, rawPassword: unknown) {
  const validation = validateUserPassword(rawPassword);
  if (!validation.ok) return validation;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, mergedIntoUserId: true },
  });
  if (!user) return { ok: false as const, message: "کاربر پیدا نشد." };
  if (user.mergedIntoUserId) return { ok: false as const, message: "برای حساب ادغام‌شده امکان تعیین رمز وجود ندارد." };

  const changedAt = new Date();
  const passwordHash = await bcrypt.hash(validation.password, BCRYPT_ROUNDS);
  try {
    await prisma.userPasswordCredential.create({ data: { userId, passwordHash, changedAt } });
  } catch (error) {
    if (!isCredentialAlreadyPresent(error)) throw error;
    return { ok: false as const, message: "برای این حساب از قبل رمز عبور تعیین شده است. برای تغییر آن رمز فعلی را وارد کن." };
  }

  await revokeOtherUserSessions(userId).catch(() => undefined);
  return { ok: true as const, changedAt };
}

/** Confirms the signed-in user knows their current password before it is replaced. */
export async function verifyUserPasswordById(userId: string, rawPassword: unknown) {
  if (typeof rawPassword !== "string" || !rawPassword) return false;
  const credential = await findUserPasswordCredential(userId);
  if (!credential?.passwordHash) return false;
  return bcrypt.compare(rawPassword.normalize("NFKC"), credential.passwordHash);
}

export async function changeUserPassword(
  userId: string,
  rawPassword: unknown,
  { requireTemporary = false }: { requireTemporary?: boolean } = {},
) {
  const validation = validateUserPassword(rawPassword);
  if (!validation.ok) return validation;

  const passwordHash = await bcrypt.hash(validation.password, BCRYPT_ROUNDS);
  const changedAt = await prisma.$transaction(async (tx) => {
    const current = await tx.userPasswordCredential.findUnique({
      where: { userId },
      select: { passwordHash: true, mustChangePassword: true, temporaryExpiresAt: true },
    });
    if (!current) throw new Error("PASSWORD_CREDENTIAL_NOT_FOUND");
    if (requireTemporary && (
      !current.mustChangePassword ||
      (current.temporaryExpiresAt && current.temporaryExpiresAt.getTime() <= Date.now())
    )) throw new Error("TEMPORARY_PASSWORD_REQUIRED");

    const recent = await tx.passwordHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { passwordHash: true },
    });
    const reused = (await Promise.all([current.passwordHash, ...recent.map((entry) => entry.passwordHash)].map((hash) => bcrypt.compare(validation.password, hash)))).some(Boolean);
    if (reused) throw new Error("PASSWORD_RECENTLY_USED");

    const changedAt = new Date();
    const updated = await tx.userPasswordCredential.updateMany({
      where: {
        userId,
        passwordHash: current.passwordHash,
        ...(requireTemporary ? {
          mustChangePassword: true,
          OR: [{ temporaryExpiresAt: null }, { temporaryExpiresAt: { gt: changedAt } }],
        } : {}),
      },
      data: { passwordHash, mustChangePassword: false, temporaryExpiresAt: null, changedAt },
    });
    if (updated.count !== 1) throw new Error("PASSWORD_CREDENTIAL_CHANGED");
    await tx.passwordHistory.create({
      data: { userId, passwordHash: current.passwordHash, source: "user_change" },
    });
    return changedAt;
  });
  await revokeUserSessions(userId).catch(() => undefined);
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
        },
      });

  const credential = user ? await findUserPasswordCredential(user.id) : null;
  const passwordHash = credential?.passwordHash;
  if (!user || !passwordHash) {
    return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  }

  const matched = await bcrypt.compare(input.password.normalize("NFKC"), passwordHash);
  if (!matched) return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  if (credential?.temporaryExpiresAt && credential.temporaryExpiresAt.getTime() <= Date.now()) {
    return { ok: false as const, message: "رمز موقت منقضی شده است. برای دریافت رمز جدید با پشتیبانی تماس بگیرید." };
  }
  if (user.status !== "active" || user.mergedIntoUserId || await isUnclaimedProvisionalUser(user.id)) {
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
      mustChangePassword: Boolean(credential?.mustChangePassword),
    },
  };
}
