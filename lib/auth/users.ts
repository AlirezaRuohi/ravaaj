import { prisma } from "@/lib/db/prisma";

export type UserRole = "maker" | "explorer" | "both";

export class UserAccessBlockedError extends Error {
  status: string;

  constructor(status: string) {
    super("این حساب امکان ورود ندارد. برای پیگیری با پشتیبانی تماس بگیر.");
    this.name = "UserAccessBlockedError";
    this.status = status;
  }
}

function assertLoginAllowed(user: { status: string; mergedIntoUserId?: string | null }) {
  if (user.status !== "active" || user.mergedIntoUserId) {
    throw new UserAccessBlockedError(user.status);
  }
}

export async function findOrCreateUserByPhone(phone: string) {
  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    assertLoginAllowed(existing);
    const user = await prisma.user.update({
      where: { id: existing.id },
      // ورود موفق با کد پیامکی خودِ شماره را تأیید می‌کند؛ تاریخ تأیید قبلی بازنویسی نمی‌شود.
      data: { lastLoginAt: new Date(), phoneVerifiedAt: existing.phoneVerifiedAt ?? new Date() },
    });
    return { user, isNewUser: false };
  }
  const user = await prisma.user.create({
    data: { phone, phoneVerifiedAt: new Date(), lastLoginAt: new Date() },
  });
  return { user, isNewUser: true };
}

export async function findOrCreateUserByIdentity(identity: {
  phone: string | null;
  email: string | null;
}) {
  const existing = identity.phone
    ? await prisma.user.findUnique({ where: { phone: identity.phone } })
    : await prisma.user.findUnique({ where: { email: identity.email! } });

  if (existing) {
    assertLoginAllowed(existing);
    const user = await prisma.user.update({
      where: { id: existing.id },
      // هر کانالی که کاربر با آن وارد شده، همان کانال تأیید می‌شود:
      // کد پیامکی ← شماره، کد ایمیلی ← ایمیل. تأیید قبلی دست‌نخورده می‌ماند.
      data: {
        lastLoginAt: new Date(),
        ...(identity.phone
          ? { phoneVerifiedAt: existing.phoneVerifiedAt ?? new Date() }
          : { emailVerifiedAt: existing.emailVerifiedAt ?? new Date() }),
      },
    });
    return { user, isNewUser: false };
  }

  const user = await prisma.user.create({
    data: {
      phone: identity.phone,
      email: identity.email,
      phoneVerifiedAt: identity.phone ? new Date() : null,
      emailVerifiedAt: identity.email ? new Date() : null,
      lastLoginAt: new Date(),
    },
  });
  return { user, isNewUser: true };
}

export async function updateUserProfile(
  userId: string,
  data: { name: string; username?: string | null; role: UserRole }
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      name: data.name,
      username: data.username || null,
      role: data.role,
      profileCompleted: true,
    },
  });
}
