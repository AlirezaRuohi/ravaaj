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
  const safeSeconds = Math.max(1, Math.floor(Number(seconds) || 300));
  if (safeSeconds < 120) return `${safeSeconds.toLocaleString("fa-IR")} ثانیه`;
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  if (remainingSeconds === 0) return `${minutes.toLocaleString("fa-IR")} دقیقه`;
  return `${minutes.toLocaleString("fa-IR")} دقیقه و ${remainingSeconds.toLocaleString("fa-IR")} ثانیه`;
}

function formatEmailOtpValidityEnglish(seconds?: number) {
  const safeSeconds = Math.max(1, Math.floor(Number(seconds) || 300));
  if (safeSeconds < 120) return `${safeSeconds} seconds`;
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  if (remainingSeconds === 0) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"} and ${remainingSeconds} seconds`;
}

function escapeEmailHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function emailOtpCopy(purpose: EmailOtpPurpose, code: string) {
  if (purpose === "admin-password-reset") {
    return {
      subject: "کد بازیابی رمز مدیریت رواج",
      preheaderLabel: "کد بازیابی رمز مدیریت رواج",
      eyebrow: "بازیابی رمز مدیریت",
      title: "کد بازیابی رمز مدیریت",
      description: "این کد را برای بازیابی رمز پنل مدیریت رواج وارد کنید.",
    };
  }
  if (purpose === "user-password-reset") {
    return {
      subject: "کد بازیابی رمز حساب رواج",
      preheaderLabel: "کد بازیابی رمز حساب رواج",
      eyebrow: "بازیابی رمز حساب",
      title: "کد بازیابی رمز عبور",
      description: "این کد را برای بازیابی رمز حساب رواج وارد کنید.",
    };
  }
  if (purpose === "admin" || purpose === "login") {
    return {
      subject: `${code} is your Rawag sign-in code`,
      preheaderLabel: "Your Rawag sign-in code",
      eyebrow: "",
      title: "Your sign-in code",
      description: purpose === "admin"
        ? "Enter this code on the Rawag admin page you left open:"
        : "Enter this code on the Rawag page you left open:",
    };
  }
  return {
    subject: "کد تأیید ایمیل شما در رواج",
    preheaderLabel: "کد تأیید ایمیل رواج",
    eyebrow: "تأیید ایمیل حساب",
    title: "کد تأیید ایمیل",
    description: "این کد را برای تأیید ایمیل حساب رواج وارد کنید.",
  };
}

export function buildEmailOtpContent(input: {
  code: string;
  purpose: EmailOtpPurpose;
  validFor: string;
  validForEnglish?: string;
}) {
  const copy = emailOtpCopy(input.purpose, input.code);
  const isSignIn = input.purpose === "login" || input.purpose === "admin";
  const htmlSubject = escapeEmailHtml(copy.subject);
  const htmlCode = escapeEmailHtml(input.code);

  if (isSignIn) {
    const validForEnglish = input.validForEnglish || input.validFor;
    const htmlDescription = escapeEmailHtml(copy.description);
    const htmlValidForEnglish = escapeEmailHtml(validForEnglish);
    const securityNote =
      "If you didn't request this email, you can safely ignore it. Never share this code with anyone.";
    const text = `Your Rawag sign-in code: ${input.code}

${copy.description}

${input.code}

The code expires in ${validForEnglish}.

${securityNote}

---
Rawag`;

    const html = `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${htmlSubject}</title>
  </head>
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;line-height:1.6;color:#1c1917;max-width:600px;margin:0 auto;padding:40px 20px;background:#ffffff;-webkit-text-size-adjust:100%;">
    <div style="text-align:center;margin-bottom:32px;">
      <h1 style="font-size:24px;font-weight:600;margin:0;color:#1c1917;">Rawag</h1>
      <p style="color:#78716c;margin:4px 0 0;">rawag.ir</p>
    </div>
    <div style="background:#fafaf9;border:1px solid #eeeae6;border-radius:12px;padding:32px;margin-bottom:24px;text-align:center;">
      <h2 style="font-size:20px;margin:0 0 8px;color:#1c1917;">Your sign-in code</h2>
      <p style="margin:0 0 20px;color:#44403c;">${htmlDescription}</p>
      <p dir="ltr" style="margin:0;font-size:36px;font-weight:600;letter-spacing:8px;color:#1c1917;font-family:'SF Mono',Menlo,Consolas,monospace;white-space:nowrap;unicode-bidi:isolate;">${htmlCode}</p>
      <p style="margin:20px 0 0;font-size:13px;color:#78716c;">The code expires in ${htmlValidForEnglish}.</p>
    </div>
    <p style="font-size:14px;color:#78716c;margin:0;">${escapeEmailHtml(securityNote)} Rawag will never ask you for it.</p>
    <hr style="border:none;border-top:1px solid #e7e5e4;margin:32px 0;">
    <p style="font-size:12px;color:#a8a29e;margin:0;text-align:center;">Rawag</p>
  </body>
</html>`;

    return { subject: copy.subject, text, html };
  }

  const securityNote =
    "اگر این درخواست را ثبت نکرده‌اید، این پیام را نادیده بگیرید. کد را در اختیار دیگران قرار ندهید.";
  const preheader = `${copy.preheaderLabel}: ${input.code}`;
  const text = `${preheader}
${copy.description}

کد یک‌بارمصرف: ${input.code}
این کد تا ${input.validFor} معتبر است.

${securityNote}

رواج
rawag.ir`;

  const htmlPreheader = escapeEmailHtml(preheader);
  const htmlEyebrow = escapeEmailHtml(copy.eyebrow);
  const htmlTitle = escapeEmailHtml(copy.title);
  const htmlDescription = escapeEmailHtml(copy.description);
  const htmlValidFor = escapeEmailHtml(input.validFor);
  const htmlSecurityNote = escapeEmailHtml(securityNote);

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light">
    <title>${htmlSubject}</title>
    <style>
      body, table, td, a, p, h1, span {
        font-family: Tahoma, "Segoe UI", Arial, sans-serif !important;
      }
      @media only screen and (max-width: 560px) {
        .email-shell { padding: 16px 8px !important; }
        .email-card { border-radius: 16px !important; }
        .email-content { padding: 20px 18px !important; }
        .otp-panel { padding: 22px 16px 20px !important; }
        .email-title { font-size: 21px !important; }
        .email-code { font-size: 34px !important; letter-spacing: 7px !important; }
      }
    </style>
  </head>
  <body bgcolor="#f7f7f9" style="margin:0;padding:0;background:#f7f7f9;color:#211f26;direction:rtl;-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;mso-hide:all;">${htmlPreheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f7f7f9" style="width:100%;margin:0;background:#f7f7f9;">
      <tr>
        <td class="email-shell" align="center" style="padding:28px 12px;">
          <table class="email-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:520px;background:#ffffff;border:1px solid #e7e4ea;border-radius:18px;box-shadow:0 8px 24px rgba(33,31,38,0.06);">
            <tr>
              <td class="email-content" style="padding:28px 28px 24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" style="text-align:center;">
                      <a href="https://rawag.ir" style="color:#211f26;text-decoration:none;font-size:20px;line-height:1.6;font-weight:800;">رواج</a>
                      <span style="display:block;margin-top:1px;color:#8a8490;font-size:12px;line-height:1.7;">rawag.ir</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:24px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fbfafc" style="width:100%;background:#fbfafc;border:1px solid #e9e5ee;border-radius:16px;">
                        <tr>
                          <td class="otp-panel" align="center" style="padding:26px 22px 22px;text-align:center;">
                            <p style="margin:0;color:#6d28d9;font-size:12px;line-height:1.8;font-weight:700;">${htmlEyebrow}</p>
                            <h1 class="email-title" style="margin:6px 0 0;color:#211f26;font-size:23px;line-height:1.65;font-weight:800;">${htmlTitle}</h1>
                            <p style="margin:8px 0 0;color:#68636e;font-size:15px;line-height:1.95;font-weight:400;">${htmlDescription}</p>
                            <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:20px auto 0;">
                              <tr>
                                <td class="email-code" dir="ltr" style="direction:ltr;unicode-bidi:isolate;white-space:nowrap;word-break:normal;color:#6d28d9;font-family:Tahoma,Arial,sans-serif !important;font-size:38px;line-height:1.25;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:9px;padding-left:9px;text-align:center;">${htmlCode}</td>
                              </tr>
                            </table>
                            <p style="margin:14px 0 0;color:#77717d;font-size:13px;line-height:1.9;">این کد تا <strong style="color:#38333d;font-weight:700;">${htmlValidFor}</strong> معتبر است.</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:18px;color:#716b76;font-size:13px;line-height:1.95;text-align:right;">${htmlSecurityNote}</td>
                  </tr>
                  <tr>
                    <td style="padding-top:18px;border-top:1px solid #efedf1;color:#9a949f;font-size:11px;line-height:1.8;text-align:center;">رواج · rawag.ir</td>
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

  return { subject: copy.subject, text, html };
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
    validForEnglish: formatEmailOtpValidityEnglish(options?.expiresInSeconds),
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

export function deliverAdminMfa(email: string, code: string, expiresInSeconds: number) {
  return sendEmailOtp(email, code, { admin: true, expiresInSeconds });
}

export function deliverAdminPasswordRecoveryCode(email: string, code: string, expiresInSeconds: number) {
  return sendEmailOtp(email, code, { purpose: "admin-password-reset", expiresInSeconds });
}

export function deliverUserPasswordRecoveryCode(
  channel: AuthChannel,
  identifier: string,
  code: string,
  expiresInSeconds: number,
) {
  if (channel === "email") {
    return sendEmailOtp(identifier, code, { purpose: "user-password-reset", expiresInSeconds });
  }
  return deliverOtp(channel, identifier, code, expiresInSeconds);
}

export function canExposeDevelopmentOtp() {
  return process.env.NODE_ENV !== "production" && process.env.AUTH_EXPOSE_DEV_OTP === "true";
}
