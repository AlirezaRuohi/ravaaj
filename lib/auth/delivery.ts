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
  if (purpose === "admin") {
    return {
      subject: `کد ورود مدیریت رواج: ${code}`,
      preheaderLabel: "کد ورود مدیریت رواج",
      eyebrow: "ورود امن مدیریت",
      title: "کد ورود دومرحله‌ای",
      description: "این کد را برای ادامه ورود دومرحله‌ای پنل مدیریت وارد کنید.",
    };
  }
  if (purpose === "account-email") {
    return {
      subject: "کد تأیید ایمیل شما در رواج",
      preheaderLabel: "کد تأیید ایمیل رواج",
      eyebrow: "تأیید ایمیل حساب",
      title: "کد تأیید ایمیل",
      description: "این کد را برای تأیید ایمیل حساب رواج وارد کنید.",
    };
  }
  return {
    subject: `کد ورود شما به رواج: ${code}`,
    preheaderLabel: "کد ورود رواج",
    eyebrow: "ورود به رواج",
    title: "کد ورود شما",
    description: "این کد را در صفحه ورود رواج وارد کنید.",
  };
}

export function buildEmailOtpContent(input: {
  code: string;
  purpose: EmailOtpPurpose;
  validFor: string;
}) {
  const copy = emailOtpCopy(input.purpose, input.code);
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

  const htmlSubject = escapeEmailHtml(copy.subject);
  const htmlPreheader = escapeEmailHtml(preheader);
  const htmlEyebrow = escapeEmailHtml(copy.eyebrow);
  const htmlTitle = escapeEmailHtml(copy.title);
  const htmlDescription = escapeEmailHtml(copy.description);
  const htmlCode = escapeEmailHtml(input.code);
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


export type AdminOtpGmailTestVariant = {
  id: string;
  label: string;
  subject: string;
  text?: string;
  html?: string;
};

function withAdminOtpTestMarkerHtml(html: string, label: string) {
  return html.replace(
    "</body>",
    `<p style="margin:24px 0 0;text-align:center;color:#bbb5c0;font-size:10px;line-height:1.8;">آزمایش ${label}</p></body>`,
  );
}

function withAdminOtpTestMarkerText(text: string, label: string) {
  return `${text}\n\nآزمایش ${label}`;
}

function withoutHiddenOtpPreheader(html: string) {
  return html.replace(
    /\s*<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;mso-hide:all;">[\s\S]*?<\/div>/,
    "",
  );
}

function withStandaloneOtpParagraph(html: string, code: string) {
  const needle = `>${code}</td>`;
  return html.replace(
    needle,
    `><p dir="ltr" style="margin:0;direction:ltr;unicode-bidi:isolate;white-space:nowrap;font:inherit;color:inherit;letter-spacing:inherit;">${code}</p></td>`,
  );
}

export function buildAdminMfaGmailTestVariants(input: {
  code: string;
  validFor: string;
}): AdminOtpGmailTestVariant[] {
  const base = buildEmailOtpContent({
    code: input.code,
    purpose: "admin",
    validFor: input.validFor,
  });
  const code = input.code;
  const security =
    "اگر این درخواست را ثبت نکرده‌اید، این پیام را نادیده بگیرید. کد را در اختیار دیگران قرار ندهید.";

  const minimalText = (
    subjectLine: string,
    description: string,
    validity = input.validFor,
  ) =>
    `${subjectLine}\n\n${description}\n\n${code}\n\nاین کد تا ${validity} معتبر است.\n\n${security}\n\nرواج\nrawag.ir`;

  const englishHtml = `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${code} is your Rawag sign-in code</title>
  </head>
  <body style="font-family:Arial,sans-serif;color:#211f26;background:#ffffff;margin:0;padding:32px 20px;">
    <div style="max-width:520px;margin:0 auto;text-align:center;">
      <div style="font-size:20px;font-weight:700;">Rawag</div>
      <div style="font-size:12px;color:#8a8490;margin-top:2px;">rawag.ir</div>
      <div style="margin-top:24px;padding:28px 20px;border:1px solid #e9e5ee;border-radius:16px;background:#fbfafc;">
        <h1 style="font-size:22px;margin:0;">Your sign-in code</h1>
        <p style="font-size:15px;color:#68636e;margin:8px 0 20px;">Enter this code on the Rawag admin page you left open:</p>
        <p dir="ltr" style="font-size:38px;font-weight:800;letter-spacing:9px;white-space:nowrap;margin:0;">${code}</p>
        <p style="font-size:13px;color:#77717d;margin:16px 0 0;">The code expires in 5 minutes.</p>
      </div>
      <p style="margin:24px 0 0;color:#bbb5c0;font-size:10px;">Test variant L</p>
    </div>
  </body>
</html>`;

  return [
    {
      id: "A",
      label: "الف",
      subject: base.subject,
      text: withAdminOtpTestMarkerText(base.text, "الف"),
      html: withAdminOtpTestMarkerHtml(base.html, "الف"),
    },
    {
      id: "B",
      label: "ب",
      subject: `${code} کد ورود مدیریت رواج`,
      text: withAdminOtpTestMarkerText(base.text, "ب"),
      html: withAdminOtpTestMarkerHtml(base.html, "ب"),
    },
    {
      id: "C",
      label: "پ",
      subject: `${code} کد ورود شما به رواج است`,
      text: withAdminOtpTestMarkerText(base.text, "پ"),
      html: withAdminOtpTestMarkerHtml(base.html, "پ"),
    },
    {
      id: "D",
      label: "ت",
      subject: `کد ورود شما به رواج: ${code}`,
      text: withAdminOtpTestMarkerText(base.text, "ت"),
      html: withAdminOtpTestMarkerHtml(base.html, "ت"),
    },
    {
      id: "E",
      label: "ث",
      subject: `کد یک بار مصرف ورود رواج: ${code}`,
      text: withAdminOtpTestMarkerText(
        minimalText(
          `کد یک بار مصرف ورود رواج: ${code}`,
          "این کد یک بار مصرف را برای ورود به پنل مدیریت رواج وارد کنید.",
        ),
        "ث",
      ),
      html: withAdminOtpTestMarkerHtml(base.html, "ث"),
    },
    {
      id: "F",
      label: "ج",
      subject: `کد تایید ورود رواج: ${code}`,
      text: withAdminOtpTestMarkerText(base.text, "ج"),
      html: withAdminOtpTestMarkerHtml(withoutHiddenOtpPreheader(base.html), "ج"),
    },
    {
      id: "G",
      label: "چ",
      subject: `برای ورود به رواج از کد ${code} استفاده کنید`,
      text: withAdminOtpTestMarkerText(base.text, "چ"),
      html: withAdminOtpTestMarkerHtml(withStandaloneOtpParagraph(base.html, code), "چ"),
    },
    {
      id: "H",
      label: "ح",
      subject: `رمز یک بار مصرف رواج: ${code}`,
      html: withAdminOtpTestMarkerHtml(withoutHiddenOtpPreheader(base.html), "ح"),
    },
    {
      id: "I",
      label: "خ",
      subject: `کد امنیتی ورود رواج: ${code}`,
      text: withAdminOtpTestMarkerText(base.text.replaceAll("۵ دقیقه", "پنج دقیقه"), "خ"),
      html: withAdminOtpTestMarkerHtml(base.html.replaceAll("۵ دقیقه", "پنج دقیقه"), "خ"),
    },
    {
      id: "J",
      label: "د",
      subject: `کد ورود دومرحله ای رواج: ${code}`,
      text: withAdminOtpTestMarkerText(
        `${code}\n\nکد ورود دومرحله ای رواج\n\nاین کد را برای ادامه ورود به پنل مدیریت وارد کنید.\n\nاین کد تا پنج دقیقه معتبر است.\n\n${security}`,
        "د",
      ),
    },
    {
      id: "K",
      label: "ذ",
      subject: `کد ورود رواج: ${code}`,
      text: withAdminOtpTestMarkerText(
        `Your Rawag sign-in code: ${code}\n\nEnter this code on the Rawag admin page you left open.\n\n${code}\n\nThe code expires in 5 minutes.`,
        "ذ",
      ),
      html: withAdminOtpTestMarkerHtml(base.html, "ذ"),
    },
    {
      id: "L",
      label: "ر",
      subject: `${code} is your Rawag sign-in code`,
      text: `Your Rawag sign-in code: ${code}\n\nEnter this code on the Rawag admin page you left open.\n\n${code}\n\nThe code expires in 5 minutes.\n\nTest variant L.`,
      html: englishHtml,
    },
  ];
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

export function deliverAdminMfa(email: string, code: string, expiresInSeconds: number) {
  return sendEmailOtp(email, code, { admin: true, expiresInSeconds });
}


export async function deliverAdminMfaGmailTestBatch(
  email: string,
  code: string,
  expiresInSeconds: number,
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

  const variants = buildAdminMfaGmailTestVariants({
    code,
    validFor: formatEmailOtpValidity(expiresInSeconds),
  });

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": `rawag-admin-otp-gmail-test/${code}`,
      },
      body: JSON.stringify(
        variants.map((variant) => ({
          from,
          to: [email],
          subject: variant.subject,
          ...(variant.text ? { text: variant.text } : {}),
          ...(variant.html ? { html: variant.html } : {}),
          headers: {
            "X-Rawag-OTP-Test-Variant": variant.id,
            "X-Entity-Ref-ID": `rawag-admin-otp-copy-${code}-${variant.id}`,
          },
          tags: [
            { name: "experiment", value: "gmail_otp_copy" },
            { name: "variant", value: variant.id.toLowerCase() },
          ],
        })),
      ),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw unknownTransportFailure(error);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    const kind: OtpDeliveryFailureKind = response.status >= 500 ? "unknown" : "rejected";
    throw deliveryError(kind, payload?.message || "ارسال دسته آزمایشی ایمیل ناموفق بود.");
  }

  return { count: variants.length };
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
