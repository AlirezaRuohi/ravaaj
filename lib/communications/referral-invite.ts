import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { renderRawagEmail } from "@/lib/communications/email-template";

const SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";
const RESEND_EMAIL_URL = "https://api.resend.com/emails";

function requiredPositiveInteger(value: string | undefined) {
  const parsed = Number(value?.trim());
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function sendReferralInviteSms(input: {
  mobile: string;
  referralCode: string;
}) {
  const { apiKey } = getSmsIrConfig();
  const templateId = requiredPositiveInteger(process.env.SMS_IR_INVITE_TEMPLATE_ID);

  if (!apiKey || !templateId) {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const response = await fetch(SMS_IR_VERIFY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      mobile: input.mobile,
      templateId,
      parameters: [{ name: "CODE", value: input.referralCode }],
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json().catch(() => null)) as
    | { status?: number; message?: string; data?: { messageId?: number } }
    | null;

  if (!response.ok || (typeof payload?.status === "number" && payload.status !== 1)) {
    console.error("SMS.ir referral invite failed", {
      httpStatus: response.status,
      providerStatus: payload?.status,
      providerMessage: payload?.message,
    });
    throw new Error("referral-sms-delivery-failed");
  }

  return {
    sent: true as const,
    provider: "sms.ir" as const,
    messageId: payload?.data?.messageId ?? null,
  };
}

export async function sendReferralInviteEmail(input: {
  to: string;
  inviterName: string;
  referralLink: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.INVITE_EMAIL_FROM?.trim() ||
    process.env.EMAIL_OTP_FROM?.trim();

  if (!apiKey || !from) {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const inviterName = input.inviterName.trim() || "یکی از دوستانت";
  const subject = `${inviterName} تو را به رواج دعوت کرده است`;
  const text = `${inviterName} تو را به رواج دعوت کرده است.\n\nرواج جایی برای معرفی محصول‌ها، ثبت نیازها و همراهی با ایده‌های خوب است.\n\nبرای عضویت از این لینک استفاده کن:\n${input.referralLink}\n\nrawag.ir`;

  const response = await fetch(RESEND_EMAIL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject,
      text,
      html: renderRawagEmail({
        title: "دعوت‌نامه عضویت در رواج",
        eyebrow: "دعوت از طرف یک دوست",
        description: `${inviterName} تو را به رواج دعوت کرده است؛ جایی برای معرفی محصول‌ها، ثبت نیازها و همراهی با ایده‌های خوب.`,
        action: { href: input.referralLink, label: "پذیرفتن دعوت" },
        footer: "این پیام توسط یکی از کاربران رواج برایت ارسال شده است.",
      }),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    console.error("Resend referral invite failed", {
      httpStatus: response.status,
      providerMessage: payload?.message,
    });
    throw new Error("referral-email-delivery-failed");
  }

  return { sent: true as const, provider: "resend" as const };
}
