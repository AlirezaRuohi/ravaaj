import type { AuthChannel } from "@/lib/auth/identity";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";

const SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";

function deliveryError(message: string) {
  const error = new Error(message);
  error.name = "OtpDeliveryError";
  return error;
}

async function sendSmsOtp(phone: string, code: string) {
  const { apiKey, templateId, codeParameter } = getSmsIrConfig();

  if (!apiKey) throw deliveryError("SMS_IR_API_KEY تنظیم نشده است.");
  if (!templateId) throw deliveryError("SMS_IR_TEMPLATE_ID معتبر نیست.");

  const response = await fetch(SMS_IR_VERIFY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      mobile: phone,
      templateId,
      parameters: [{ name: codeParameter, value: code }],
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json().catch(() => null)) as
    | { status?: number; message?: string }
    | null;
  if (!response.ok || (typeof payload?.status === "number" && payload.status !== 1)) {
    console.error("SMS.ir verify request failed", {
      httpStatus: response.status,
      providerStatus: payload?.status,
      providerMessage: payload?.message,
    });
    throw deliveryError(payload?.message || "ارسال پیامک از سمت سرویس‌دهنده ناموفق بود.");
  }
}

type EmailOtpPurpose = "login" | "account-email" | "admin";

function formatEmailOtpValidity(seconds?: number, fallback?: string) {
  if (fallback) return fallback;
  const safeSeconds = Math.max(60, Number(seconds) || 300);
  const minutes = Math.max(1, Math.ceil(safeSeconds / 60));
  return `${minutes.toLocaleString("fa-IR")} دقیقه`;
}

function buildEmailOtpContent(input: {
  code: string;
  purpose: EmailOtpPurpose;
  validFor: string;
}) {
  const isAdmin = input.purpose === "admin";
  const isAccountEmail = input.purpose === "account-email";
  const subject = isAdmin
    ? "کد دومرحله‌ای مدیریت رواج"
    : isAccountEmail
      ? "کد تأیید ایمیل شما در رواج"
      : "کد ورود شما به رواج";
  const eyebrow = isAdmin
    ? "امنیت پنل مدیریت"
    : isAccountEmail
      ? "تأیید ایمیل حساب"
      : "ورود امن";
  const title = isAdmin
    ? "کد ورود مدیریت"
    : isAccountEmail
      ? "ایمیل خود را تأیید کنید"
      : "ورود به رواج";
  const description = isAdmin
    ? "کد زیر را برای ادامه ورود دومرحله‌ای وارد کنید."
    : isAccountEmail
      ? "کد زیر را در بخش تنظیمات حساب وارد کنید تا ایمیل شما تأیید شود."
      : "کد زیر را در صفحه ورود وارد کنید.";
  const action = isAdmin
    ? "این کد فقط برای ورود به پنل مدیریت معتبر است."
    : isAccountEmail
      ? "تا پیش از تأیید، این ایمیل به حساب شما متصل نمی‌شود."
      : "این کد فقط برای ورود به حساب شما معتبر است.";
  const brandUrl = "https://rawag.ir";
  const logoUrl = `${brandUrl}/icons/ravaj.svg`;

  const text = `${title}\n\nکد تأیید: ${input.code}\nاعتبار کد: ${input.validFor}\n\n${description}\n${action}\n\nاگر شما این درخواست را ثبت نکرده‌اید، ایمیل را نادیده بگیرید و کد را در اختیار کسی قرار ندهید.\n\nrawag.ir`;

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f7f9;color:#111827;font-family:Tahoma,Arial,sans-serif;direction:rtl;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;background:#f6f7f9;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:500px;background:#ffffff;border:1px solid #e7e9ee;border-radius:22px;overflow:hidden;box-shadow:0 10px 30px rgba(15,23,42,0.05);">
            <tr>
              <td style="padding:30px 28px 26px;text-align:center;">
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto;">
                  <tr>
                    <td style="padding-left:9px;vertical-align:middle;">
                      <a href="${brandUrl}" style="display:block;text-decoration:none;">
                        <img src="${logoUrl}" width="40" height="40" alt="رواج" style="display:block;width:40px;height:40px;border:0;outline:none;">
                      </a>
                    </td>
                    <td style="vertical-align:middle;">
                      <a href="${brandUrl}" style="color:#111827;text-decoration:none;font-size:15px;line-height:1.4;font-weight:900;">رواج</a>
                    </td>
                  </tr>
                </table>

                <p style="margin:18px 0 0;color:#7c3aed;font-size:11px;line-height:1.8;font-weight:800;letter-spacing:-0.1px;">${eyebrow}</p>
                <h1 style="margin:5px 0 0;color:#111827;font-size:22px;line-height:1.7;font-weight:900;letter-spacing:-0.4px;">${title}</h1>
                <p style="margin:7px auto 0;max-width:360px;color:#6b7280;font-size:12px;line-height:2;">${description}</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;">
                  <tr>
                    <td dir="ltr" align="center" style="padding:18px 12px;border:1px solid #ddd6fe;border-radius:16px;background:#faf9ff;color:#6d28d9;font-size:31px;line-height:1;font-weight:900;letter-spacing:10px;">${input.code}</td>
                  </tr>
                </table>

                <p style="margin:13px 0 0;color:#6b7280;font-size:11px;line-height:1.9;">
                  این کد تا <strong style="color:#374151;">${input.validFor}</strong> معتبر است.
                </p>
                <p style="margin:3px 0 0;color:#9ca3af;font-size:10px;line-height:1.9;">${action}</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-top:1px solid #eef0f3;">
                  <tr>
                    <td style="padding-top:18px;color:#9ca3af;font-size:10px;line-height:2;text-align:center;">
                      اگر این درخواست را شما ثبت نکرده‌اید، این ایمیل را نادیده بگیرید و کد را با کسی به اشتراک نگذارید.
                    </td>
                  </tr>
                </table>

                <p style="margin:11px 0 0;">
                  <a href="${brandUrl}" style="color:#7c3aed;text-decoration:none;font-size:11px;font-weight:900;">rawag.ir</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

async function sendEmailOtp(
  email: string,
  code: string,
  options?: {
    admin?: boolean;
    purpose?: Exclude<EmailOtpPurpose, "admin">;
    validFor?: string;
    expiresInSeconds?: number;
  },
) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom = process.env.EMAIL_OTP_FROM?.trim();
  const from = configuredFrom || (process.env.NODE_ENV === "production" ? "" : "رواج <login@rawag.ir>");
  if (!apiKey) throw deliveryError("RESEND_API_KEY تنظیم نشده است.");
  if (!from) throw deliveryError("EMAIL_OTP_FROM در محیط Production تنظیم نشده است.");

  const purpose: EmailOtpPurpose = options?.admin
    ? "admin"
    : options?.purpose ?? "login";
  const content = buildEmailOtpContent({
    code,
    purpose,
    validFor: formatEmailOtpValidity(options?.expiresInSeconds, options?.validFor),
  });

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: content.subject,
      text: content.text,
      html: content.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw deliveryError(payload?.message || "ارسال ایمیل از سمت سرویس‌دهنده ناموفق بود.");
  }
}

export async function deliverOtp(channel: AuthChannel, identifier: string, code: string) {
  if (channel === "email") return sendEmailOtp(identifier, code);
  return sendSmsOtp(identifier, code);
}

export function deliverAccountEmailVerification(
  email: string,
  code: string,
  expiresInSeconds: number,
) {
  return sendEmailOtp(email, code, {
    purpose: "account-email",
    expiresInSeconds,
  });
}

export function deliverAdminMfa(email: string, code: string) {
  return sendEmailOtp(email, code, { admin: true, validFor: "۵ دقیقه" });
}

export function canExposeDevelopmentOtp() {
  return process.env.NODE_ENV !== "production" && process.env.AUTH_EXPOSE_DEV_OTP === "true";
}
