import { prisma } from "@/lib/db/prisma";

export type UserRole = "maker" | "explorer" | "both";

export async function findOrCreateUserByPhone(phone: string) {
  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: { lastLoginAt: new Date(), phoneVerifiedAt: new Date() },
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
    const user = await prisma.user.update({
      where: { id: existing.id },
      data: {
        lastLoginAt: new Date(),
        ...(identity.phone ? { phoneVerifiedAt: new Date() } : { emailVerifiedAt: new Date() }),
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
