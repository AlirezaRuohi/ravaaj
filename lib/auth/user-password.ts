import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { UserAccessBlockedError } from "@/lib/auth/users";
import { revokeUserSessions } from "@/lib/auth/session";

export const USER_PASSWORD_MIN_LENGTH = 8;
export const USER_PASSWORD_MAX_LENGTH = 128;
const BCRYPT_ROUNDS = 12;

export type PasswordValidationResult =
  | { ok: true; password: string }
  | { ok: false; message: string };

export function validateUserPassword(value: unknown): PasswordValidationResult {
  if (typeof value !== "string") {
    return { ok: false, message: "رمز عبور معتبر نیست." };
  }
  const password = value.normalize("NFKC");
  if (password.length < USER_PASSWORD_MIN_LENGTH) {
    return { ok: false, message: `رمز عبور باید حداقل ${USER_PASSWORD_MIN_LENGTH} کاراکتر باشد.` };
  }
  if (password.length > USER_PASSWORD_MAX_LENGTH) {
    return { ok: false, message: `رمز عبور نباید بیشتر از ${USER_PASSWORD_MAX_LENGTH} کاراکتر باشد.` };
  }
  if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) {
    return { ok: false, message: "رمز عبور باید حداقل یک حرف و یک عدد داشته باشد." };
  }
  return { ok: true, password };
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
          passwordCredential: { select: { passwordHash: true } },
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
          passwordCredential: { select: { passwordHash: true } },
        },
      });

  const passwordHash = user?.passwordCredential?.passwordHash;
  if (!user || !passwordHash) {
    return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
  }

  const matched = await bcrypt.compare(input.password.normalize("NFKC"), passwordHash);
  if (!matched) return { ok: false as const, message: "ایمیل/موبایل یا رمز عبور اشتباه است." };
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
    },
  };
}
