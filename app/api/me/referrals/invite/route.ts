import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { validateAuthIdentity } from "@/lib/auth/identity";
import { ensureReferralCode } from "@/lib/auth/referrals";
import { listReferralLinks } from "@/lib/auth/referral-links";
import { prisma } from "@/lib/db/prisma";
import {
  sendReferralInviteEmail,
  sendReferralInviteSms,
} from "@/lib/communications/referral-invite";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

function publicSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/+$/, "");
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }

  const ipLimit = await consumeRateLimit({
    namespace: "referral-invite-ip",
    identifier: getClientIp(request),
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfter);

  const userLimit = await consumeRateLimit({
    namespace: "referral-invite-user",
    identifier: userId,
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!userLimit.allowed) {
    return rateLimitResponse(userLimit.retryAfter, "تعداد دعوت‌های این ساعت به حد مجاز رسیده است. کمی بعد دوباره تلاش کن.");
  }

  const payload = (await request.json().catch(() => null)) as { recipient?: unknown } | null;
  const identity = validateAuthIdentity(payload?.recipient);
  if (!identity.ok) {
    return NextResponse.json({ ok: false, message: identity.message }, { status: 400 });
  }

  const recipientLimit = await consumeRateLimit({
    namespace: "referral-invite-recipient",
    identifier: `${userId}:${identity.identifier}`,
    limit: 2,
    windowSeconds: 24 * 60 * 60,
  });
  if (!recipientLimit.allowed) {
    return rateLimitResponse(recipientLimit.retryAfter, "برای این مخاطب امروز دعوت ارسال شده است.");
  }

  const inviter = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, phone: true, email: true },
  });
  if (!inviter) {
    return NextResponse.json({ ok: false, message: "حساب کاربری پیدا نشد." }, { status: 404 });
  }

  const isOwnContact =
    (identity.channel === "email" && inviter.email?.toLowerCase() === identity.identifier) ||
    (identity.channel === "sms" && inviter.phone === identity.identifier);
  if (isOwnContact) {
    return NextResponse.json({ ok: false, message: "نمی‌توانی دعوت را برای اطلاعات تماس خودت بفرستی." }, { status: 400 });
  }

  const existingUser = await prisma.user.findFirst({
    where: identity.channel === "email"
      ? { email: identity.identifier }
      : { phone: identity.identifier },
    select: { id: true },
  });
  if (existingUser) {
    return NextResponse.json({ ok: false, message: "این مخاطب قبلاً عضو رواج شده است." }, { status: 409 });
  }

  const referralCode = await ensureReferralCode(userId);
  const aliases = await listReferralLinks(userId);
  const preferredCode = aliases.find((alias) => alias.active)?.code ?? referralCode;
  const referralLink = `${publicSiteUrl()}/invite/${encodeURIComponent(preferredCode.toLowerCase())}`;

  try {
    if (identity.channel === "email") {
      const result = await sendReferralInviteEmail({
        to: identity.identifier,
        inviterName: inviter.name?.trim() || "یکی از دوستانت",
        referralLink,
      });
      if (!result.sent) {
        return NextResponse.json(
          { ok: false, message: "ارسال ایمیل دعوت هنوز روی سرور فعال نشده است." },
          { status: 503 },
        );
      }
      return NextResponse.json({ ok: true, channel: "email", message: "ایمیل دعوت ارسال شد." });
    }

    const result = await sendReferralInviteSms({
      mobile: identity.identifier,
      referralCode,
    });
    if (!result.sent) {
      return NextResponse.json(
        { ok: false, message: "ارسال پیامک دعوت هنوز روی سرور فعال نشده است." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, channel: "sms", message: "پیامک دعوت ارسال شد." });
  } catch (error) {
    console.error("Referral invite delivery failed", {
      userId,
      channel: identity.channel,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { ok: false, message: "ارسال دعوت انجام نشد. کمی بعد دوباره تلاش کن." },
      { status: 502 },
    );
  }
}
