import { prisma } from "@/lib/db/prisma";

export type AccountContactChannel = "email" | "phone";

export const ACCOUNT_CONTACT_IN_USE = "ACCOUNT_CONTACT_IN_USE";

export function accountContactConflictPayload(channel: AccountContactChannel) {
  const email = channel === "email";
  return {
    title: email ? "این ایمیل قبلاً ثبت شده است" : "این شماره قبلاً ثبت شده است",
    message: email
      ? "این ایمیل متعلق به حساب دیگری است و نمی‌توانی آن را به حساب فعلی متصل کنی."
      : "این شماره موبایل متعلق به حساب دیگری است و نمی‌توانی آن را به حساب فعلی متصل کنی.",
    suggestion: email
      ? "از ایمیل دیگری استفاده کن یا برای دسترسی به حساب قبلی با همان ایمیل وارد شو."
      : "از شماره دیگری استفاده کن یا برای دسترسی به حساب قبلی با همان شماره وارد شو.",
    errorCode: ACCOUNT_CONTACT_IN_USE,
  };
}

export async function isAccountContactUsedByAnotherUser(
  channel: AccountContactChannel,
  identifier: string,
  currentUserId: string,
) {
  const owner = await prisma.user.findFirst({
    where: channel === "email"
      ? { email: { equals: identifier, mode: "insensitive" }, id: { not: currentUserId } }
      : { phone: identifier, id: { not: currentUserId } },
    select: { id: true },
  });
  return Boolean(owner && owner.id !== currentUserId);
}

export function isAccountContactUniqueError(error: unknown) {
  return Boolean(error && typeof error === "object" &&
    "code" in error && error.code === "P2002");
}
