import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { creditWallet } from "@/lib/wallet/service";
import { WalletBucket } from "@prisma/client";
import { listReferralLinks, referralAliasExists, resolveReferralOwner, type ReferralLink } from "@/lib/auth/referral-links";

// اعتبار هدیه به ازای هر دعوتِ موفق (وقتی دعوت‌شده پروفایلش را کامل کند)
export const REFERRAL_REWARD = 5000;
export const REFERRAL_COOKIE = "ravaj_ref";

// بدون کاراکترهای مبهم (0/O/1/I) تا کد خواندنی بماند
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(len = 6) {
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

// کدِ دعوتِ یکتای کاربر را برمی‌گرداند؛ اگر نداشت، می‌سازد و ذخیره می‌کند.
export async function ensureReferralCode(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
  if (user?.referralCode) return user.referralCode;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode(6);
    if (await referralAliasExists(code)) continue;
    try {
      await prisma.user.update({ where: { id: userId }, data: { referralCode: code } });
      return code;
    } catch {
      // برخوردِ یکتایی → دوباره تلاش با کد جدید
    }
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const fallback = randomCode(9);
    if (await referralAliasExists(fallback)) continue;
    try {
      await prisma.user.update({ where: { id: userId }, data: { referralCode: fallback } });
      return fallback;
    } catch {
      const existing = await prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
      if (existing?.referralCode) return existing.referralCode;
    }
  }
  throw new Error("امکان ساخت کد دعوت یکتا وجود ندارد.");
}

// هنگام ساخت کاربرِ جدید: اگر با کد دعوتِ معتبری آمده، او را به دعوت‌کننده وصل کن.
export async function applyReferralOnSignup(newUserId: string, code: string | null | undefined) {
  const clean = code?.trim().toUpperCase();
  if (!clean) return;
  const inviterId = await resolveReferralOwner(clean);
  if (!inviterId || inviterId === newUserId) return;
  await prisma.user.update({ where: { id: newUserId, referredById: null }, data: { referredById: inviterId } });
}

// وقتی دعوت‌شده برای اولین بار پروفایلش را کامل کرد: به دعوت‌کننده اعتبار + اعلان بده.
export async function rewardReferrer(inviterId: string, newUserId: string, newUserName: string | null) {
  await prisma.$transaction((tx) => creditWallet(tx, {
    userId: inviterId,
    bucket: WalletBucket.bonus,
    amount: REFERRAL_REWARD,
    type: "referral_reward",
    referenceType: "user",
    referenceId: newUserId,
    idempotencyKey: `referral-reward:${inviterId}:${newUserId}`,
    description: "پاداش دعوت موفق",
  }));
  await dbCreateNotification({
    userId: inviterId,
    type: "wallet_referral",
    title: "دعوت موفق 🎉",
    body: `${newUserName?.trim() || "یکی از دوستانت"} با دعوت تو در رواج عضو شد و ${REFERRAL_REWARD.toLocaleString("fa-IR")} تومان اعتبار هدیه به کیف پولت اضافه شد.`,
    targetHref: "/me?view=wallet",
  });
}

export type ReferralOverview = {
  code: string;
  links: ReferralLink[];
  primaryCode: string;
  successful: number;
  pending: number;
  creditEarned: number;
  rewardPerInvite: number;
  friends: Array<{ name: string; status: "joined" | "pending"; joinedAt: string }>;
};

// خلاصهٔ واقعیِ دعوت‌های کاربر برای پنل «دعوت دوستان».
export async function getReferralOverview(userId: string): Promise<ReferralOverview> {
  const code = await ensureReferralCode(userId);
  const [links, referred] = await Promise.all([listReferralLinks(userId), prisma.user.findMany({
    where: { referredById: userId },
    select: { name: true, profileCompleted: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  })]);
  const successful = referred.filter((u) => u.profileCompleted).length;
  const pending = referred.length - successful;
  return {
    code,
    links,
    primaryCode: links.find((link) => link.active)?.code ?? code,
    successful,
    pending,
    creditEarned: successful * REFERRAL_REWARD,
    rewardPerInvite: REFERRAL_REWARD,
    friends: referred.map((u, i) => ({
      name: u.name?.trim() || `دوستِ ${i + 1}`,
      status: u.profileCompleted ? "joined" : "pending",
      joinedAt: u.createdAt.toISOString(),
    })),
  };
}
