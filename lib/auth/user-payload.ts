import type { User, WalletAccount } from "@prisma/client";

type UserWithWallet = User & { walletAccount?: Pick<WalletAccount, "bonusBalance"> | null };

export function maskPhone(phone: string | null | undefined) {
  return phone && phone.length >= 8 ? `${phone.slice(0, 4)}***${phone.slice(-4)}` : phone ?? "";
}

// Fields that count toward "profile completion".
const COMPLETION_FIELDS: Array<keyof User> = ["name", "username", "email", "city", "address", "bio", "avatar", "role"];

export function profileCompletion(user: User): number {
  const filled = COMPLETION_FIELDS.filter((f) => {
    if (f === "email") return Boolean(user.email && user.emailVerifiedAt);
    const v = user[f];
    return typeof v === "string" ? v.trim().length > 0 : v != null;
  }).length;
  return Math.round((filled / COMPLETION_FIELDS.length) * 100);
}

export function publicUser(user: UserWithWallet) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    phoneVerifiedAt: user.phoneVerifiedAt ? user.phoneVerifiedAt.toISOString() : null,
    role: user.role,
    phone: user.phone,
    maskedPhone: maskPhone(user.phone),
    city: user.city,
    address: user.address,
    postalCode: user.postalCode,
    bio: user.bio,
    avatar: user.avatar,
    credit: user.walletAccount?.bonusBalance ?? 0,
    profileCompleted: user.profileCompleted,
    profileCompletion: profileCompletion(user),
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}
