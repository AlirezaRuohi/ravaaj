import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getRavaajSupportEmailAddress, normalizeRavaajEmailSender } from "@/lib/communications/email-domain";

const SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";
const RESEND_EMAIL_URL = "https://api.resend.com/emails";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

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
  const from = normalizeRavaajEmailSender(
    process.env.INVITE_EMAIL_FROM?.trim() ||
    process.env.EMAIL_OTP_FROM?.trim() ||
    "",
  );

  if (!apiKey || !from) {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const inviterName = input.inviterName.trim() || "یکی از دوستانت";
  const safeInviterName = escapeHtml(inviterName);
  const safeReferralLink = escapeHtml(input.referralLink);
  const subject = `${inviterName} تو را به رواج دعوت کرده است`;
  const siteHost = new URL(getPublicSiteUrl()).host;
  const text = `${inviterName} تو را به رواج دعوت کرده است.\n\nرواج جایی برای معرفی محصول‌ها، ثبت نیازها و همراهی با ایده‌های خوب است.\n\nبرای عضویت از این لینک استفاده کن:\n${input.referralLink}\n\n${siteHost}`;

  const response = await fetch(RESEND_EMAIL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      reply_to: getRavaajSupportEmailAddress(),
      subject,
      text,
      html: `<!doctype html>
<html lang="fa" dir="rtl">
  <body dir="rtl" style="direction:rtl;margin:0;background:#f6f4f9;font-family:Tahoma,Arial,sans-serif;color:#18151f">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center" style="padding:24px 12px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fff;border:1px solid #e7e1ed;border-radius:20px">
            <tr>
              <td lang="fa" dir="rtl" align="right" style="direction:rtl;padding:28px;text-align:right">
                <div style="font-size:18px;font-weight:900;color:#6d28d9">رواج</div>
                <h1 dir="rtl" style="direction:rtl;margin:20px 0 10px;font-size:21px;line-height:1.8">دعوت‌نامه عضویت در رواج</h1>
                <p dir="rtl" style="direction:rtl;margin:0;color:#625b69;font-size:14px;line-height:2"><strong>${safeInviterName}</strong> تو را به رواج دعوت کرده است؛ جایی برای معرفی محصول‌ها، ثبت نیازها و همراهی با ایده‌های خوب.</p>
                <a href="${safeReferralLink}" dir="rtl" style="direction:rtl;display:inline-block;margin-top:22px;background:#6d28d9;color:#fff;text-decoration:none;border-radius:12px;padding:12px 20px;font-size:13px;font-weight:900">پذیرفتن دعوت</a>
                <p dir="rtl" style="direction:rtl;margin:22px 0 0;color:#9a93a0;font-size:11px;line-height:1.9">این پیام توسط یکی از کاربران رواج برایت ارسال شده است.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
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
