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
      : "ورود امن به رواج";
  const title = isAdmin
    ? "کد دومرحله‌ای شما آماده است"
    : isAccountEmail
      ? "ایمیل خود را تأیید کنید"
      : "کد ورود شما آماده است";
  const description = isAdmin
    ? "برای ادامه ورود به پنل مدیریت، کد زیر را در صفحه تأیید وارد کنید."
    : isAccountEmail
      ? "برای ثبت این ایمیل در حساب رواج، کد زیر را در فرم تنظیمات حساب وارد کنید."
      : "برای ورود به حساب رواج، کد زیر را در صفحه ورود وارد کنید.";
  const action = isAdmin
    ? "این کد فقط برای ورود دومرحله‌ای مدیریت معتبر است."
    : isAccountEmail
      ? "تا پیش از واردکردن این کد، ایمیل جدید به حساب شما متصل نمی‌شود."
      : "این کد فقط برای ورود به حساب شما معتبر است.";

  const text = `${title}\n\nکد تأیید: ${input.code}\nاعتبار کد: ${input.validFor}\n\n${description}\n${action}\n\nاگر شما این درخواست را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید و کد را در اختیار کسی قرار ندهید.\n\nrawag.ir`;

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f3ff;color:#172033;font-family:Tahoma,Arial,sans-serif;direction:rtl;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;background:#f5f3ff;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #ede9fe;border-radius:28px;overflow:hidden;box-shadow:0 18px 50px rgba(76,29,149,.10);">
            <tr>
              <td style="padding:28px;background-color:#6d28d9;background-image:linear-gradient(135deg,#7c3aed 0%,#6d28d9 55%,#c026d3 100%);color:#ffffff;text-align:right;">
                <div style="display:inline-block;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.20);font-size:12px;font-weight:700;">${eyebrow}</div>
                <h1 style="margin:16px 0 8px;font-size:26px;line-height:1.6;font-weight:900;">${title}</h1>
                <p style="margin:0;color:#ede9fe;font-size:14px;line-height:2;">${description}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 12px;text-align:center;color:#64748b;font-size:13px;font-weight:700;">کد تأیید شما</p>
                <div dir="ltr" style="margin:0 auto;padding:18px 14px;border-radius:20px;background:#f5f3ff;border:1px solid #ddd6fe;color:#6d28d9;text-align:center;font-size:36px;line-height:1;font-weight:900;letter-spacing:12px;">${input.code}</div>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px;width:100%;">
                  <tr>
                    <td style="padding:13px 16px;border-radius:16px;background:#f8fafc;border:1px solid #e2e8f0;color:#475569;font-size:13px;line-height:2;text-align:right;">
                      <strong style="color:#334155;">اعتبار کد:</strong> ${input.validFor}<br>
                      ${action}
                    </td>
                  </tr>
                </table>
                <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:2;text-align:right;">اگر شما این درخواست را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید. برای حفظ امنیت حساب، کد را برای هیچ‌کس ارسال نکنید.</p>
                <div style="margin-top:24px;padding-top:20px;border-top:1px solid #ede9fe;text-align:center;">
                  <a href="https://rawag.ir" style="display:inline-block;color:#6d28d9;text-decoration:none;font-size:13px;font-weight:900;">rawag.ir</a>
                  <p style="margin:8px 0 0;color:#94a3b8;font-size:11px;line-height:1.8;">رواج؛ جایی برای نیازها، همراهی‌ها و ایده‌های ارزشمند</p>
                </div>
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
