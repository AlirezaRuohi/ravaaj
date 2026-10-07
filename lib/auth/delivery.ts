import type { AuthChannel } from "@/lib/auth/identity";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";
import { renderRawagEmail } from "@/lib/communications/email-template";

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
    ? `کد بازیابی رمز مدیریت رواج: ${input.code}`
    : isUserPasswordReset
      ? `کد بازیابی رمز حساب رواج: ${input.code}`
    : isAdmin
      ? `کد ورود مدیریت رواج: ${input.code}`
    : isAccountEmail
      ? `کد تأیید ایمیل رواج: ${input.code}`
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
  const previewLine = isLogin
    ? `کد ورود رواج: ${input.code} — اعتبار: ${input.validFor}`
    : `کد تأیید رواج: ${input.code} — اعتبار: ${input.validFor}`;
  const text = `${previewLine}\n\n${title}\n\nکد یک‌بارمصرف: ${input.code}\nاعتبار کد: ${input.validFor}\n\n${description}\n${action}\n\n${securityNote}\n\nrawag.ir`;

  const html = renderRawagEmail({
    title,
    eyebrow,
    description,
    preheader: previewLine,
    code: {
      value: input.code,
      label: "کد یک‌بارمصرف رواج",
      validFor: input.validFor,
      note: action,
    },
    footer: securityNote,
  });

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
