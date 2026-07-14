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
    ? "برای ادامه ورود دومرحله‌ای، کد زیر را وارد کنید."
    : isAccountEmail
      ? "این کد را در تنظیمات حساب وارد کنید تا ایمیل به حساب شما متصل شود."
      : "این کد را در صفحه ورود وارد کنید.";
  const action = isAdmin
    ? "این کد فقط برای ورود به پنل مدیریت معتبر است."
    : isAccountEmail
      ? "تا پیش از تأیید، این ایمیل به حساب شما متصل نمی‌شود."
      : "این کد فقط برای ورود به حساب شما معتبر است.";
  const brandUrl = "https://rawag.ir";
  const logoUrl = `${brandUrl}/icons/ravaj.svg`;
  const regularFontUrl = `${brandUrl}/font/Vazir.woff2`;
  const boldFontUrl = `${brandUrl}/font/Vazir-Bold.woff2`;

  const text = `${title}\n\nکد تأیید: ${input.code}\nاعتبار کد: ${input.validFor}\n\n${description}\n${action}\n\nاگر این درخواست را شما ثبت نکرده‌اید، ایمیل را نادیده بگیرید و کد را در اختیار کسی قرار ندهید.\n\nrawag.ir`;

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${subject}</title>
    <style>
      @font-face {
        font-family: "VazirmatnEmail";
        src: url("${regularFontUrl}") format("woff2");
        font-style: normal;
        font-weight: 400;
      }
      @font-face {
        font-family: "VazirmatnEmail";
        src: url("${boldFontUrl}") format("woff2");
        font-style: normal;
        font-weight: 700 900;
      }
      body, table, td, a, p, h1, span {
        font-family: "VazirmatnEmail", Tahoma, Arial, sans-serif !important;
      }
      @media only screen and (max-width: 560px) {
        .email-shell { padding: 18px 10px !important; }
        .email-card { border-radius: 18px !important; }
        .email-content { padding: 26px 20px 22px !important; }
        .email-title { font-size: 23px !important; }
        .email-code { font-size: 34px !important; letter-spacing: 7px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f3eff8;color:#181824;direction:rtl;-webkit-text-size-adjust:100%;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:0;background:#f3eff8;">
      <tr>
        <td class="email-shell" align="center" style="padding:34px 14px;">
          <table class="email-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:540px;background:#ffffff;border:1px solid #e6def1;border-radius:24px;overflow:hidden;box-shadow:0 14px 40px rgba(73,49,101,0.08);">
            <tr>
              <td style="height:5px;background:#7c3aed;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="email-content" style="padding:30px 30px 26px;text-align:right;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="vertical-align:middle;text-align:right;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="vertical-align:middle;padding-left:11px;">
                            <a href="${brandUrl}" style="display:block;text-decoration:none;">
                              <span style="display:block;width:46px;height:46px;border-radius:14px;background:#f2ecfb;border:1px solid #e4d8f5;text-align:center;line-height:46px;">
                                <img src="${logoUrl}" width="30" height="30" alt="رواج" style="display:inline-block;width:30px;height:30px;vertical-align:middle;border:0;outline:none;text-decoration:none;object-fit:contain;">
                              </span>
                            </a>
                          </td>
                          <td style="vertical-align:middle;text-align:right;">
                            <a href="${brandUrl}" style="display:block;color:#1d1825;text-decoration:none;font-size:17px;line-height:1.5;font-weight:900;">رواج</a>
                            <span style="display:block;margin-top:1px;color:#81778c;font-size:11px;line-height:1.8;font-weight:500;">rawag.ir</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <p style="margin:26px 0 0;color:#7c3aed;font-size:12px;line-height:1.9;font-weight:800;">${eyebrow}</p>
                <h1 class="email-title" style="margin:5px 0 0;color:#181824;font-size:26px;line-height:1.65;font-weight:900;letter-spacing:-0.4px;">${title}</h1>
                <p style="margin:8px 0 0;color:#6f6878;font-size:14px;line-height:2.05;font-weight:400;">${description}</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;">
                  <tr>
                    <td style="padding:18px 18px;border:1px solid #d9caee;border-radius:17px;background:#f8f5fc;text-align:center;">
                      <span class="email-code" dir="ltr" style="display:inline-block;color:#6d28d9;font-family:Tahoma,Arial,sans-serif !important;font-size:38px;line-height:1.2;font-weight:900;letter-spacing:9px;padding-left:9px;">${input.code}</span>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:15px;">
                  <tr>
                    <td style="padding:12px 14px;border-radius:13px;background:#fbfafc;color:#625b6c;font-size:12px;line-height:2;font-weight:500;text-align:right;">
                      اعتبار کد: <strong style="color:#282230;font-weight:900;">${input.validFor}</strong><br>
                      <span style="color:#8b8493;">${action}</span>
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-top:1px solid #eee9f2;">
                  <tr>
                    <td style="padding-top:18px;color:#8f8798;font-size:11px;line-height:2;text-align:right;font-weight:400;">
                      اگر این درخواست را شما ثبت نکرده‌اید، این ایمیل را نادیده بگیرید و کد را با کسی به اشتراک نگذارید.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <p style="margin:14px 0 0;color:#8f8798;font-size:10px;line-height:1.9;text-align:center;">این پیام به‌صورت خودکار از طرف رواج ارسال شده است.</p>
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
