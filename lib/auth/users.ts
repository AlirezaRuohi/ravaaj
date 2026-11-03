import { prisma } from "@/lib/db/prisma";
import { isUnclaimedProvisionalUser } from "@/lib/auth/provisional-access";

export type UserRole = "maker" | "explorer" | "both";

// پیام کوتاه هر وضعیتی که ورود را می‌بندد؛ در همه مسیرها یکسان است.
const ACCOUNT_ACCESS_MESSAGES: Record<string, string> = {
  merged: "این حساب با حساب دیگری ادغام شده است. با حساب اصلی وارد شو.",
  deleted: "این حساب حذف شده است. برای بازگردانی با پشتیبانی تماس بگیر.",
  removed: "این حساب حذف شده است. برای بازگردانی با پشتیبانی تماس بگیر.",
  suspended: "این حساب معلق شده است. با پشتیبانی تماس بگیر.",
  inactive: "این حساب غیرفعال شده است. با پشتیبانی تماس بگیر.",
  limited: "این حساب محدود شده است. با پشتیبانی تماس بگیر.",
  blocked: "این حساب مسدود شده است. با پشتیبانی تماس بگیر.",
  unclaimed: "این پروفایل هنوز تحویل داده نشده است. برای بررسی مالکیت با پشتیبانی تماس بگیر.",
  banned: "این حساب مسدود شده است. با پشتیبانی تماس بگیر.",
};

export const ACCOUNT_ACCESS_DEFAULT_MESSAGE =
  "این حساب امکان ورود ندارد. برای پیگیری با پشتیبانی تماس بگیر.";

export function accountAccessMessage(status: string) {
  return ACCOUNT_ACCESS_MESSAGES[status] ?? ACCOUNT_ACCESS_DEFAULT_MESSAGE;
}

export class UserAccessBlockedError extends Error {
  status: string;

  constructor(status: string) {
    super(accountAccessMessage(status));
    this.name = "UserAccessBlockedError";
    this.status = status;
  }
}

async function assertLoginAllowed(user: { id: string; status: string; mergedIntoUserId?: string | null }) {
  if (user.status !== "active" || user.mergedIntoUserId) {
    // حساب ادغام‌شده status فعال دارد، پس جداگانه پیام می‌گیرد.
    throw new UserAccessBlockedError(user.mergedIntoUserId ? "merged" : user.status);
  }
  if (await isUnclaimedProvisionalUser(user.id)) throw new UserAccessBlockedError("unclaimed");
}

export type LoginEligibility =
  | { allowed: true }
  | { allowed: false; status: string; message: string };

/**
 * وضعیت حساب را پیش از ارسال کد بررسی می‌کند تا حساب مسدود، حذف‌شده یا
 * ادغام‌شده همان اول جواب بگیرد، نه بعد از وارد کردن کد.
 * شماره/ایمیل ثبت‌نشده مجاز است؛ اولین ورود همان ثبت‌نام است.
 */
export async function checkIdentityLoginEligibility(identity: {
  phone?: string | null;
  email?: string | null;
}): Promise<LoginEligibility> {
  const where = identity.phone
    ? { phone: identity.phone }
    : identity.email
      ? { email: identity.email }
      : null;
  if (!where) return { allowed: true };

  const user = await prisma.user.findUnique({
    where,
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!user) return { allowed: true };
  if (user.status === "active" && !user.mergedIntoUserId && !await isUnclaimedProvisionalUser(user.id)) return { allowed: true };

  const status = user.mergedIntoUserId ? "merged" : user.status !== "active" ? user.status : "unclaimed";
  return { allowed: false, status, message: accountAccessMessage(status) };
}

export async function findOrCreateUserByPhone(phone: string) {
  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    await assertLoginAllowed(existing);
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
    await assertLoginAllowed(existing);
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
