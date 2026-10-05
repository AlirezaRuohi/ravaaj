import type { AuthChannel } from "@/lib/auth/identity";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";

const SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";

export type OtpDeliveryFailureKind = "configuration" | "rejected" | "unknown";

export class OtpDeliveryError extends Error {
  readonly kind: OtpDeliveryFailureKind;

  constructor(kind: OtpDeliveryFailureKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "OtpDeliveryError";
    this.kind = kind;
  }
}

export function isOtpDeliveryError(error: unknown): error is OtpDeliveryError {
  return error instanceof OtpDeliveryError;
}

function deliveryError(kind: OtpDeliveryFailureKind, message: string, cause?: unknown) {
  return new OtpDeliveryError(kind, message, cause === undefined ? undefined : { cause });
}

function unknownTransportFailure(error: unknown) {
  if (isOtpDeliveryError(error)) return error;
  const message = error instanceof Error ? error.message : "خطای ارتباط با سرویس ارسال";
  return deliveryError("unknown", message, error);
}

async function sendSmsOtp(phone: string, code: string) {
  const { apiKey, templateId, codeParameter } = getSmsIrConfig();

  if (!apiKey) throw deliveryError("configuration", "SMS_IR_API_KEY تنظیم نشده است.");
  if (!templateId) throw deliveryError("configuration", "SMS_IR_TEMPLATE_ID معتبر نیست.");

  let response: Response;
  try {
    response = await fetch(SMS_IR_VERIFY_URL, {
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
  } catch (error) {
    // A timeout/network failure does NOT prove that SMS.ir rejected the send.
    // The provider may already have accepted the message. Callers must put the
    // recipient into a short uncertainty window instead of retrying immediately.
    throw unknownTransportFailure(error);
  }

  const payload = (await response.json().catch(() => null)) as
    | { status?: number; message?: string }
    | null;
  if (!response.ok || (typeof payload?.status === "number" && payload.status !== 1)) {
    console.error("SMS.ir verify request failed", {
      httpStatus: response.status,
      providerStatus: payload?.status,
      providerMessage: payload?.message,
    });
    // 5xx responses are treated conservatively: the provider may have accepted
    // the request before failing to return a reliable acknowledgement.
    const kind: OtpDeliveryFailureKind = response.status >= 500 ? "unknown" : "rejected";
    throw deliveryError(kind, payload?.message || "ارسال پیامک از سمت سرویس‌دهنده ناموفق بود.");
  }
}

type EmailOtpPurpose = "login" | "account-email" | "admin" | "admin-password-reset" | "user-password-reset";

function formatEmailOtpValidity(seconds?: number, fallback?: string) {
  if (fallback) return fallback;
  const safeSeconds = Math.max(60, Math.floor(Number(seconds) || 300));
  if (safeSeconds < 120) return `${safeSeconds.toLocaleString("fa-IR")} ثانیه`;
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  if (remainingSeconds === 0) return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  return `${minutes.toLocaleString("fa-IR")} دقیقه و ${remainingSeconds.toLocaleString("fa-IR")} ثانیه`;
}

function buildEmailOtpContent(input: {
  code: string;
  purpose: EmailOtpPurpose;
  validFor: string;
}) {
  const isAdminReset = input.purpose === "admin-password-reset";
  const isUserPasswordReset = input.purpose === "user-password-reset";
  const isAdmin = input.purpose === "admin" || isAdminReset;
  const isAccountEmail = input.purpose === "account-email";
  const isLogin = input.purpose === "login";
  const subject = isAdminReset
    ? "کد بازیابی رمز مدیریت رواج"
    : isUserPasswordReset
      ? "کد بازیابی رمز حساب رواج"
    : isAdmin
      ? "کد دومرحله‌ای مدیریت رواج"
    : isAccountEmail
      ? "کد تأیید ایمیل شما در رواج"
      : `کد ورود رواج: ${input.code}`;
  const eyebrow = isAdminReset
    ? "بازیابی رمز پنل مدیریت"
    : isUserPasswordReset
      ? "بازیابی رمز حساب کاربری"
    : isAdmin
      ? "امنیت پنل مدیریت"
    : isAccountEmail
      ? "تأیید ایمیل حساب"
      : "ورود به حساب";
  const title = isAdminReset
    ? "کد بازیابی رمز ادمین"
    : isUserPasswordReset
      ? "کد بازیابی رمز عبور"
    : isAdmin
      ? "کد ورود مدیریت"
    : isAccountEmail
      ? "ایمیل خود را تأیید کنید"
      : "کد ورودت آماده است";
  const description = isAdminReset
    ? "برای تنظیم رمز جدید پنل مدیریت، کد زیر را وارد کنید."
    : isUserPasswordReset
      ? "برای تنظیم رمز جدید حساب رواج، کد زیر را وارد کنید."
    : isAdmin
      ? "برای ادامه ورود دومرحله‌ای، کد زیر را وارد کنید."
    : isAccountEmail
      ? "این کد را در تنظیمات حساب وارد کنید تا ایمیل به حساب شما متصل شود."
      : "برای ادامه ورود به رواج، این کد را در صفحه ورود وارد کن.";
  const action = isAdminReset
    ? "این کد فقط برای بازیابی رمز پنل مدیریت معتبر است."
    : isUserPasswordReset
      ? "این کد فقط برای بازیابی رمز حساب کاربری شما معتبر است."
    : isAdmin
      ? "این کد فقط برای ورود به پنل مدیریت معتبر است."
    : isAccountEmail
      ? "تا پیش از تأیید، این ایمیل به حساب شما متصل نمی‌شود."
      : "این کد فقط برای همین درخواست ورود قابل استفاده است.";
  const securityNote = isAdmin
    ? "اگر این درخواست را شما ثبت نکرده‌اید، ایمیل را نادیده بگیرید و کد را در اختیار کسی قرار ندهید."
    : "اگر خودت این درخواست را ثبت نکردی، لازم نیست کاری انجام بدهی؛ این ایمیل را نادیده بگیر و کد را با کسی به اشتراک نگذار.";
  const brandUrl = "https://rawag.ir";

  const previewLine = isLogin
    ? `کد ورود: ${input.code} — اعتبار: ${input.validFor}`
    : `کد تأیید: ${input.code}`;
  const text = `${previewLine}\n\n${title}\n\nکد تأیید: ${input.code}\nاعتبار کد: ${input.validFor}\n\n${description}\n${action}\n\n${securityNote}\n\nrawag.ir`;

  // Email clients such as Gmail do not reliably load external web fonts or SVG
  // images inside message bodies. The template deliberately uses dependable
  // system fonts and no decorative logo placeholder; sender branding belongs
  // to the mailbox/BIMI avatar, not the HTML body.
  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${subject}</title>
    <style>
      body, table, td, a, p, h1, span {
        font-family: Tahoma, "Segoe UI", Arial, sans-serif !important;
      }
      @media only screen and (max-width: 560px) {
        .email-shell { padding: 16px 8px !important; }
        .email-card { border-radius: 18px !important; }
        .email-content { padding: 24px 20px 22px !important; }
        .email-title { font-size: 22px !important; }
        .email-code { font-size: 34px !important; letter-spacing: 7px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f4f1f8;color:#18151f;direction:rtl;-webkit-text-size-adjust:100%;">
    ${isLogin ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">کد ورود رواج: ${input.code} — اعتبار: ${input.validFor}</div>` : ""}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:0;background:#f4f1f8;">
      <tr>
        <td class="email-shell" align="center" style="padding:26px 12px;">
          <table class="email-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:520px;background:#ffffff;border:1px solid #e3dcec;border-radius:22px;overflow:hidden;box-shadow:0 12px 34px rgba(72,48,96,0.08);">
            <tr>
              <td style="height:4px;background:#6d28d9;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td class="email-content" style="padding:28px 28px 24px;text-align:right;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="text-align:right;">
                      <a href="${brandUrl}" style="display:inline-block;color:#211a29;text-decoration:none;font-size:19px;line-height:1.7;font-weight:900;">رواج</a>
                      <span style="display:block;margin-top:1px;color:#8b8294;font-size:11px;line-height:1.8;font-weight:400;">rawag.ir</span>
                    </td>
                  </tr>
                </table>

                <p style="margin:24px 0 0;color:#6d28d9;font-size:12px;line-height:1.9;font-weight:700;">${eyebrow}</p>
                <h1 class="email-title" style="margin:5px 0 0;color:#18151f;font-size:25px;line-height:1.7;font-weight:900;letter-spacing:-0.35px;">${title}</h1>
                <p style="margin:8px 0 0;color:#706878;font-size:14px;line-height:2;font-weight:400;">${description}</p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px;">
                  <tr>
                    <td style="padding:18px 16px;border:1px solid #d8ccec;border-radius:16px;background:#faf8fd;text-align:center;">
                      <span class="email-code" dir="ltr" style="display:inline-block;color:#6d28d9;font-family:Tahoma,Arial,sans-serif !important;font-size:38px;line-height:1.2;font-weight:900;letter-spacing:9px;padding-left:9px;">${input.code}</span>
                    </td>
                  </tr>
                </table>

                <p style="margin:15px 0 0;color:#655d6e;font-size:12px;line-height:2;text-align:right;">
                  اعتبار کد: <strong style="color:#27212e;font-weight:900;">${input.validFor}</strong><br>
                  <span style="color:#8a8292;">${action}</span>
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;border-top:1px solid #eee9f2;">
                  <tr>
                    <td style="padding-top:17px;color:#91899a;font-size:11px;line-height:2;text-align:right;font-weight:400;">
                      ${securityNote}
                    </td>
                  </tr>
                </table>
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

function brandedEmailSender(configuredFrom: string) {
  const match = configuredFrom.match(/<([^<>]+)>/);
  const address = (match?.[1] ?? configuredFrom).trim();
  return `رواج <${address}>`;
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
  const from = configuredFrom
    ? brandedEmailSender(configuredFrom)
    : process.env.NODE_ENV === "production"
      ? ""
      : "رواج <login@rawag.ir>";
  if (!apiKey) throw deliveryError("configuration", "RESEND_API_KEY تنظیم نشده است.");
  if (!from) throw deliveryError("configuration", "EMAIL_OTP_FROM در محیط Production تنظیم نشده است.");

  const purpose: EmailOtpPurpose = options?.admin
    ? "admin"
    : options?.purpose ?? "login";
  const content = buildEmailOtpContent({
    code,
    purpose,
    validFor: formatEmailOtpValidity(options?.expiresInSeconds, options?.validFor),
  });

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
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
  } catch (error) {
    throw unknownTransportFailure(error);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    const kind: OtpDeliveryFailureKind = response.status >= 500 ? "unknown" : "rejected";
    throw deliveryError(kind, payload?.message || "ارسال ایمیل از سمت سرویس‌دهنده ناموفق بود.");
  }
}

export async function deliverOtp(
  channel: AuthChannel,
  identifier: string,
  code: string,
  expiresInSeconds?: number,
) {
  if (channel === "email") return sendEmailOtp(identifier, code, { expiresInSeconds });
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

export function deliverAdminPasswordRecoveryCode(email: string, code: string) {
  return sendEmailOtp(email, code, { purpose: "admin-password-reset", validFor: "۱۰ دقیقه" });
}

export function deliverUserPasswordRecoveryCode(channel: AuthChannel, identifier: string, code: string) {
  if (channel === "email") return sendEmailOtp(identifier, code, { purpose: "user-password-reset", validFor: "۱۰ دقیقه" });
  return deliverOtp(channel, identifier, code);
}

export function canExposeDevelopmentOtp() {
  return process.env.NODE_ENV !== "production" && process.env.AUTH_EXPOSE_DEV_OTP === "true";
}
