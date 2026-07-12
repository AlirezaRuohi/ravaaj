import type { AuthChannel } from "@/lib/auth/identity";

const SMS_IR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";
const DEVELOPMENT_SMS_TEMPLATE_ID = 115980;

function deliveryError(message: string) {
  const error = new Error(message);
  error.name = "OtpDeliveryError";
  return error;
}

async function sendSmsOtp(phone: string, code: string) {
  const apiKey = process.env.SMS_IR_API_KEY?.trim();
  const templateValue = process.env.SMS_IR_TEMPLATE_ID?.trim()
    || (process.env.NODE_ENV === "production" ? "" : String(DEVELOPMENT_SMS_TEMPLATE_ID));
  const templateId = Number(templateValue);
  const parameterName = process.env.SMS_IR_CODE_PARAMETER?.trim() || "CODE";

  if (!apiKey) throw deliveryError("SMS_IR_API_KEY تنظیم نشده است.");
  if (!Number.isInteger(templateId) || templateId <= 0) {
    throw deliveryError("SMS_IR_TEMPLATE_ID معتبر نیست.");
  }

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
      parameters: [{ name: parameterName, value: code }],
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json().catch(() => null)) as
    | { status?: number; message?: string }
    | null;
  if (!response.ok || (typeof payload?.status === "number" && payload.status !== 1)) {
    throw deliveryError(payload?.message || "ارسال پیامک از سمت سرویس‌دهنده ناموفق بود.");
  }
}

async function sendEmailOtp(email: string, code: string, options?: { admin?: boolean; validFor?: string }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom = process.env.EMAIL_OTP_FROM?.trim();
  const from = configuredFrom || (process.env.NODE_ENV === "production" ? "" : "رواج <login@rawag.ir>");
  if (!apiKey) throw deliveryError("RESEND_API_KEY تنظیم نشده است.");
  if (!from) throw deliveryError("EMAIL_OTP_FROM در محیط Production تنظیم نشده است.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: options?.admin ? "کد دومرحله‌ای مدیریت رواج" : "کد ورود شما به رواج",
      text: `${options?.admin ? "کد دومرحله‌ای مدیریت" : "کد ورود شما به رواج"}: ${code}\n\nاین کد ${options?.validFor || "۹۰ ثانیه"} اعتبار دارد.\nrawag.ir`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:2;color:#172033"><h2>${options?.admin ? "تایید مدیریت رواج" : "ورود به رواج"}</h2><p>${options?.admin ? "کد دومرحله‌ای شما" : "کد ورود شما"}:</p><p dir="ltr" style="font-size:30px;font-weight:800;letter-spacing:8px;color:#6d28d9">${code}</p><p>این کد ${options?.validFor || "۹۰ ثانیه"} اعتبار دارد.</p><p><a href="https://rawag.ir">rawag.ir</a></p></div>`,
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

export function deliverAdminMfa(email: string, code: string) {
  return sendEmailOtp(email, code, { admin: true, validFor: "۵ دقیقه" });
}

export function canExposeDevelopmentOtp() {
  return process.env.NODE_ENV !== "production" && process.env.AUTH_EXPOSE_DEV_OTP === "true";
}
